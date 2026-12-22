import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
    const lines = await readFile(output, "utf8").catch(() => "");
    return { stdout, events: lines.split("\n").filter(Boolean).map(JSON.parse) };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

// Without a session, Wrangler answers and also exits with an error.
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

  async plan(_directory, site, _build, { preview }) {
    const { host } = new URL(site.site.url);
    return {
      worker: site.site.name,
      changes_live_site: !preview,
      address: preview ? "a separate preview address" : host,
      dns: !preview && site.deploy.custom_domain ? `points ${host} at the Worker` : "no change",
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

  async publish(directory, site) {
    const event = await upload(directory, site, ["deploy"], "deploy");
    return { url: site.site.url, version: event.version_id, targets: event.targets };
  },

  async rollbackPlan(_directory, site, { preview, to }) {
    if (preview) {
      throw badInput("A Cloudflare preview is a separate version: there is nothing to roll back", {
        next: ["To roll back the live site, leave out --preview."],
      });
    }
    if (to && !VERSION_ID.test(to)) {
      throw badInput("--to must be a Cloudflare version id");
    }
    return {
      worker: site.site.name,
      changes_live_site: true,
      to: to ?? "the version before the current one",
    };
  },

  async rollback(directory, site, { to }) {
    const target = to ? [to] : [];
    await configured(directory, site, ["rollback", ...target, "--yes", "--message", "WebmIA rollback"]);
    return { url: site.site.url, to: to ?? "previous" };
  },
};
