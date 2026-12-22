import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { currentBuild, STATE_DIRECTORY, writeState } from "../build.js";
import { badInput, WebmiaError } from "../envelope.js";
import { legalWarnings, loadSite } from "../site-file.js";
import { browserProblems } from "./browser.js";
import { readDocument } from "./document.js";
import { pageProblems } from "./rules.js";
import { addressOf, siteProblems } from "./site-rules.js";

const TEXT_FILE = /\.(?:html|css|m?js|xml|txt)$/;
const REPORT = "verify.json";

async function readContents(dist, files) {
  const contents = new Map();
  for (const file of files.filter((candidate) => TEXT_FILE.test(candidate.path))) {
    contents.set(file.path, await readFile(join(dist, file.path)));
  }
  return contents;
}

export function staticProblems({ site, files, contents, preview }) {
  const pages = new Map(
    [...contents]
      .filter(([path]) => path.endsWith(".html"))
      .map(([path, content]) => [addressOf(path), readDocument(content.toString("utf8"))]),
  );
  const sitemap = contents.get("sitemap.xml")?.toString("utf8") ?? "";
  const problems = [...pages].flatMap(([page, document]) =>
    pageProblems(document, { preview }).map((problem) => ({ ...problem, page })),
  );
  problems.push(...siteProblems({ site, pages, files, contents, preview, sitemap }));
  return { problems, addresses: [...pages.keys()] };
}

/** Checks the current build and saves the report that publishing requires. */
export async function verifySite(directory, { browser = false } = {}) {
  const site = await loadSite(directory);
  const { files, hash, mode } = await currentBuild(directory, site);
  const dist = join(directory, "dist");
  const contents = await readContents(dist, files);
  const { problems, addresses } = staticProblems({ site, files, contents, preview: mode === "preview" });
  let screenshots = [];
  if (browser) {
    const folder = join(directory, STATE_DIRECTORY, "screenshots");
    const seen = await browserProblems({ dist, files, addresses, screenshots: folder });
    problems.push(...seen.problems);
    screenshots = seen.screenshots;
  }
  const passed = !problems.some((problem) => problem.level === "error");
  const report = { mode, browser, passed, hash, pages: addresses.length, problems, screenshots };
  await writeState(directory, REPORT, report);
  return { report, warnings: legalWarnings(site) };
}

/** Refuses to continue unless this exact build passed every check for the given mode. */
export async function requireVerified(directory, site, mode) {
  const build = await currentBuild(directory, site);
  const flag = mode === "preview" ? " --preview" : "";
  const next = [`webmia build${flag}`, "webmia verify --browser"];
  if (build.mode !== mode) {
    throw badInput(`dist/ holds a ${build.mode} build, not a ${mode} one`, { next });
  }
  const text = await readFile(join(directory, STATE_DIRECTORY, REPORT), "utf8").catch((cause) => {
    throw badInput("The build has not been verified", { cause, next: next.slice(1) });
  });
  const report = JSON.parse(text);
  if (report.hash !== build.hash || !report.browser) {
    throw badInput("This build has not been verified in a browser", { next: next.slice(1) });
  }
  if (!report.passed) {
    throw new WebmiaError("The build did not pass its checks", { next: next.slice(1) });
  }
  return build;
}
