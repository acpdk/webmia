/** Attack: tests/deploy.test.js */
import { badInput, WebmiaError } from "../envelope.js";
import { legalWarnings } from "../legal/index.js";
import { loadSite } from "../site-file.js";
import { requireVerified } from "../verify/index.js";
import { liveProblems } from "../verify/live.js";
import { cloudflare } from "./cloudflare.js";
import { sftp } from "./sftp.js";

const ADAPTERS = { cloudflare, sftp };

function adapterFor({ deploy: { target } }) {
  if (target === "files") {
    throw badInput("This site is uploaded by hand: deploy.target is files", {
      next: ["webmia pack <platform>", "webmia deploy verify, once it is online"],
    });
  }
  return ADAPTERS[target];
}

const again = (command) => [
  `Show the plan to the person. If they approve it: webmia deploy ${command} --yes`,
];

export async function deployCheck(directory) {
  const site = await loadSite(directory);
  const data = await adapterFor(site).check(directory, site);
  return { summary: `Ready to use ${site.deploy.target}`, data };
}

/** Uploads a preview or publishes. Without `yes`, it only says what it would do. */
export async function deployUpload(directory, { preview, yes, adopt }) {
  const site = await loadSite(directory);
  const build = await requireVerified(directory, preview ? "preview" : "production");
  const adapter = adapterFor(site);
  const command = `${preview ? "preview" : "publish"}${adopt ? " --adopt" : ""}`;
  const warnings = legalWarnings(site);
  if (!yes) {
    const plan = await adapter.plan(directory, site, build, { preview, adopt });
    return { summary: "Plan only: nothing was uploaded", data: { plan }, warnings, next: again(command) };
  }
  const data = await adapter[preview ? "preview" : "publish"](directory, site, build, { adopt });
  const flag = preview ? ` --preview --url ${data.url}` : "";
  return {
    summary: preview ? `Preview uploaded: ${data.url}` : `Published: ${data.url}`,
    data,
    warnings,
    next: [`webmia deploy verify${flag}`],
  };
}

export async function deployRollback(directory, { preview, yes, to }) {
  const site = await loadSite(directory);
  const adapter = adapterFor(site);
  const plan = await adapter.rollbackPlan(directory, site, { preview, to });
  if (!yes) {
    const command = `rollback${preview ? " --preview" : ""}${to ? ` --to ${to}` : ""}`;
    return { summary: "Plan only: nothing was changed", data: { plan }, next: again(command) };
  }
  const data = await adapter.rollback(directory, site, { preview, to: plan.to });
  return {
    summary: `Rolled back: ${data.url}`,
    data,
    next: [`webmia deploy verify${preview ? " --preview" : ""}`],
  };
}

export async function deployVerify(directory, { preview, url }) {
  const site = await loadSite(directory);
  const target = url ?? (preview ? site.deploy.sftp?.preview_url : site.site.url);
  const origin = URL.parse(target ?? "")?.origin;
  if (!origin?.startsWith("http")) {
    throw new WebmiaError("There is no address to check", {
      next: ["Add --url with the published address."],
    });
  }
  const problems = await liveProblems(site, { origin, preview });
  if (problems.length > 0) {
    throw new WebmiaError(`${origin} has ${problems.length} problem(s)`, { data: { problems } });
  }
  return { summary: `${origin} answers as expected`, data: { pages: site.pages.length } };
}
