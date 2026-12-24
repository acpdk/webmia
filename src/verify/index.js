/** Attack: tests/verify.test.js */
import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { currentBuild, readState, STATE_DIRECTORY, writeState } from "../build.js";
import { STRUCTURES } from "../draw.js";
import { badInput, WebmiaError } from "../envelope.js";
import { legalWarnings } from "../legal/index.js";
import { loadSite } from "../site-file.js";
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
    pageProblems(document, { preview, origin: site.site.url }).map((problem) => ({ ...problem, page })),
  );
  problems.push(...siteProblems({ site, pages, files, contents, preview, sitemap }));
  return { problems, addresses: [...pages.keys()] };
}

function pictureLevel(site, mode) {
  const { imagery, structure } = site.design;
  const opensWithout = structure !== undefined && STRUCTURES[structure].opensWith !== "picture";
  if (imagery === "type" || opensWithout) return undefined;
  return mode === "preview" ? "warning" : "error";
}

/** The pages to open: all of them, or only one while it is being designed. */
function chosen(addresses, page) {
  if (page && !addresses.includes(page)) {
    throw badInput(`${page} is not a page of this build`, { next: addresses });
  }
  return page ? [page] : addresses;
}

/**
 * Checks the current build and saves the report that publishing requires. With `page`, the browser opens
 * only that one, and the report does not allow publishing.
 */
export async function verifySite(directory, { browser = false, page } = {}) {
  const site = await loadSite(directory);
  const { files, hash, mode, site_file } = await currentBuild(directory);
  const dist = join(directory, "dist");
  const contents = await readContents(dist, files);
  const found = staticProblems({ site, files, contents, preview: mode === "preview" });
  const { addresses } = found;
  const problems = found.problems.filter((problem) => !page || problem.page === page);
  let screenshots = [];
  if (browser) {
    const folder = join(directory, STATE_DIRECTORY, "screenshots");
    const seen = await browserProblems({
      origin: site.site.url,
      dist,
      files,
      addresses: chosen(addresses, page),
      screenshots: folder,
      pictureLevel: pictureLevel(site, mode),
      about: {
        business: site.business,
        action: site.strategy.primary_action.href,
        language: site.site.language,
      },
    });
    problems.push(...seen.problems);
    screenshots = seen.screenshots.map((path) => relative(directory, path));
  }
  const passed = !problems.some((problem) => problem.level === "error");
  const report = {
    mode,
    browser: browser && !page,
    passed,
    hash,
    site_file,
    pages: page ? 1 : addresses.length,
    not_opened: page ? addresses.length - 1 : 0,
    problems,
    screenshots,
  };
  await writeState(directory, REPORT, report);
  const decided = Object.entries(site.decisions ?? {}).map(
    ([discipline, { decision, page: shownOn, words }]) => ({
      discipline,
      decision,
      page: shownOn,
      proof: words ?? "only the look review can tell",
    }),
  );
  return { report, decided, warnings: legalWarnings(site), isByHand: site.deploy.target === "files" };
}

/** Refuses to continue unless this exact build passed every check for the given mode. */
export async function requireVerified(directory, mode) {
  const build = await currentBuild(directory);
  const flag = mode === "preview" ? " --preview" : "";
  const next = [`webmia build${flag}`, "webmia verify --browser"];
  if (build.mode !== mode) {
    throw badInput(`dist/ holds a ${build.mode} build, not a ${mode} one`, { next });
  }
  const report = await readState(directory, REPORT);
  const isSame = ["hash", "mode", "site_file"].every((key) => report?.[key] === build[key]);
  if (!isSame || !report.browser) {
    throw badInput("This build has not been verified in a browser", { next: next.slice(1) });
  }
  if (!report.passed) {
    throw new WebmiaError("The build did not pass its checks", { next: next.slice(1) });
  }
  return build;
}
