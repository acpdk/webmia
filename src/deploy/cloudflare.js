/** Attack: tests/fuzz/cloudflare.test.js */
import dns from "node:dns/promises";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { STATE_DIRECTORY, writeState } from "../build.js";
import { badInput, EXIT, WebmiaError } from "../envelope.js";
import { run } from "../process.js";

export const WRANGLER = "wrangler@4.173.1";
const COMPATIBILITY_DATE = "2026-12-01";
const CONFIG = "wrangler.json";
const VERSION_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Wrangler's settings, generated from site.yaml so that there is one source of truth. */
export function wranglerConfig(site) {
  const customDomain = site.deploy.custom_domain;
  return {
    name: site.site.name,
    compatibility_date: COMPATIBILITY_DATE,
    workers_dev: !customDomain,
    preview_urls: true,
    ...(customDomain ? { routes: [{ pattern: new URL(site.site.url).host, custom_domain: true }] } : {}),
    assets: {
      directory: "../dist",
      html_handling: "force-trailing-slash",
      not_found_handling: "404-page",
    },
  };
}

async function wrangler(directory, args) {
  const folder = await mkdtemp(join(tmpdir(), "webmia-"));
  const output = join(folder, "wrangler.ndjson");
  try {
    const { stdout } = await run("npx", ["--yes", WRANGLER, ...args], {
      cwd: directory,
      env: { WRANGLER_OUTPUT_FILE_PATH: output, WRANGLER_SEND_METRICS: "false", CI: "1" },
    });
    // Discarded: not every command writes a report, and `upload` refuses to go on without one.
    const lines = await readFile(output, "utf8").catch(() => "");
    return { stdout, events: lines.split("\n").filter(Boolean).map(JSON.parse) };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/** Without a session, Wrangler answers and also exits with an error. */
async function whoAmI(directory) {
  const stdout = await wrangler(directory, ["whoami", "--json"]).then(
    (result) => result.stdout,
    (cause) => {
      if (cause.exit === EXIT.missingTool) throw cause;
      return cause.data?.stdout ?? "";
    },
  );
  try {
    return JSON.parse(stdout);
  } catch (cause) {
    throw new WebmiaError("Wrangler did not say which account it uses", { cause, data: { stdout } });
  }
}

async function configured(directory, site, args) {
  await writeState(directory, CONFIG, wranglerConfig(site));
  return wrangler(directory, [...args, "--config", join(STATE_DIRECTORY, CONFIG)]);
}

async function upload(directory, site, args, type) {
  const { events } = await configured(directory, site, args);
  const event = events.find((candidate) => candidate.type === type);
  if (!event) {
    throw new WebmiaError(`Wrangler finished without reporting a ${type}`, { data: { events } });
  }
  return event;
}

const NO_WORKER = /\bcode: (?:10007|10090)\b/;

/** What the Worker has served, oldest first; empty when it does not exist yet. */
async function deployments(directory, site) {
  const args = ["deployments", "list", "--name", site.site.name, "--json"];
  const { stdout } = await wrangler(directory, args).catch((cause) => {
    if (NO_WORKER.test(`${cause.data?.stdout}${cause.data?.stderr}`)) return { stdout: "[]" };
    throw cause;
  });
  return publishedVersions(stdout);
}

/** What this code uses of Wrangler's answer: a version goes back to Wrangler as an argument. */
const deploymentList = z.array(
  z.object({
    created_on: z.string(),
    versions: z.array(z.object({ version_id: z.string().regex(VERSION_ID), percentage: z.number() })).min(1),
  }),
);

/** Reads Wrangler's list of deployments, keeping the version that most visitors got from each. */
export function publishedVersions(stdout) {
  try {
    return deploymentList.parse(JSON.parse(stdout)).map(({ created_on: date, versions }) => ({
      date,
      version: versions.toSorted((one, other) => other.percentage - one.percentage)[0].version_id,
    }));
  } catch (cause) {
    throw new WebmiaError("Wrangler did not say what the Worker has published", { cause, data: { stdout } });
  }
}

/** The version to go back to. A rollback is a deployment too, so going back again must not undo it. */
export function versionBefore(history) {
  const versions = [];
  for (const { version } of history) {
    const earlier = versions.indexOf(version);
    if (earlier >= 0) versions.length = earlier;
    versions.push(version);
  }
  return versions.at(-2);
}

/** Where a domain points today. */
async function recordsOf(host) {
  const lookUp = (type) =>
    dns.resolve(host, type).catch((cause) => {
      if (["ENOTFOUND", "ENODATA"].includes(cause.code)) return [];
      throw new WebmiaError(`Could not look up where ${host} points today`, { cause });
    });
  const found = await Promise.all(
    ["CNAME", "A", "AAAA"].map(async (type) => (await lookUp(type)).map((value) => `${type} ${value}`)),
  );
  return found.flat();
}

/** Wrangler takes a domain over without asking, and a rollback does not give it back. */
async function prepare(directory, site, { preview, adopt }) {
  const history = await deployments(directory, site);
  const { host } = new URL(site.site.url);
  const records = !preview && site.deploy.custom_domain ? await recordsOf(host) : [];
  if (records.length > 0 && history.length === 0 && !adopt) {
    throw new WebmiaError(`${host} is already in use, and publishing would take it over`, {
      data: { records },
      next: [
        "Ask the user what is there today, and keep these records: a rollback does not restore them.",
        "If they want this site there, add --adopt.",
      ],
    });
  }
  return { history, host, records };
}

export const cloudflare = {
  async check(directory) {
    const account = await whoAmI(directory);
    if (!account.loggedIn) {
      throw badInput("Wrangler is not signed in to Cloudflare", {
        next: [`npx ${WRANGLER} login`, "Or set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID."],
      });
    }
    return { accounts: (account.accounts ?? []).map(({ name }) => name) };
  },

  async plan(directory, site, _build, { preview, adopt }) {
    const { history, host, records } = await prepare(directory, site, { preview, adopt });
    return {
      worker: site.site.name,
      changes_live_site: !preview,
      address: preview ? "a separate preview address" : host,
      dns: !preview && site.deploy.custom_domain ? `points ${host} at the Worker` : "no change",
      domain_points_today_to: records,
      worker_last_published: history.at(-1)?.date ?? "never",
    };
  },

  async preview(directory, site) {
    const event = await upload(directory, site, ["versions", "upload"], "version-upload");
    if (!event.preview_url) {
      throw new WebmiaError("Cloudflare stored the version without a preview address", {
        data: { version: event.version_id },
        next: ["Turn on preview URLs for the Worker in Cloudflare's dashboard and try again."],
      });
    }
    return { url: event.preview_url, version: event.version_id };
  },

  async publish(directory, site, _build, { adopt }) {
    await prepare(directory, site, { preview: false, adopt });
    const event = await upload(directory, site, ["deploy"], "deploy");
    return { url: site.site.url, version: event.version_id, targets: event.targets };
  },

  async rollbackPlan(directory, site, { preview, to }) {
    if (preview) {
      throw badInput("A Cloudflare preview is a separate version: there is nothing to roll back", {
        next: ["To roll back the live site, leave out --preview."],
      });
    }
    if (to && !VERSION_ID.test(to)) {
      throw badInput("--to must be a Cloudflare version id");
    }
    const target = to ?? versionBefore(await deployments(directory, site));
    if (!target) {
      throw new WebmiaError("There is no version before this one", {
        next: ["Build an earlier version of the site and publish it."],
      });
    }
    return { worker: site.site.name, changes_live_site: true, to: target, changes_dns: false };
  },

  async rollback(directory, site, { to }) {
    await configured(directory, site, ["rollback", to, "--yes", "--message", "WebmIA rollback"]);
    return { url: site.site.url, to };
  },
};
