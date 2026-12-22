import { gzipSync } from "node:zlib";
import { resourceUrls } from "./rules.js";

const KB = 1024;
const BUDGETS = [
  { kind: "HTML", limit: 40 * KB, matches: /\.html$/ },
  { kind: "JavaScript", limit: 20 * KB, matches: /\.m?js$/ },
  { kind: "CSS", limit: 20 * KB, matches: /\.css$/ },
];
const LARGE_IMAGE = 300 * KB;
const ERROR_PAGE = "/404.html";

const error = (rule, page, detail) => ({ rule, level: "error", page, detail });

/** The address a built HTML file is served at. */
export const addressOf = (file) => `/${file}`.replace(/\/index\.html$/, "/");

function structureProblems({ site, pages, preview, sitemap }) {
  const declared = new Map(site.pages.map((page) => [page.path, page]));
  const problems = site.pages
    .filter((page) => !pages.has(page.path))
    .map((page) => error("site-map", page.path, "is in site.yaml but was not built"));
  for (const [address, document] of pages) {
    const page = declared.get(address);
    if (address === ERROR_PAGE) {
      continue;
    }
    if (!page) {
      problems.push(error("site-map", address, "was built but is not in site.yaml"));
      continue;
    }
    const shouldIndex = page.index && !preview;
    if (document.noindex === shouldIndex) {
      problems.push(error("robots", address, shouldIndex ? "asks not to be indexed" : "must carry noindex"));
    }
    const canonical = `${site.site.url}${address}`;
    if (document.link("canonical") !== canonical) {
      problems.push(error("canonical", address, `canonical must be ${canonical}`));
    }
    if (page.index && !sitemap.includes(`<loc>${canonical}</loc>`)) {
      problems.push(error("sitemap", address, "is missing from sitemap.xml"));
    }
  }
  if (!pages.has(ERROR_PAGE)) {
    problems.push(error("error-page", ERROR_PAGE, "was not built"));
  }
  return problems;
}

function uniquenessProblems({ pages }) {
  const problems = [];
  for (const [rule, read] of [
    ["unique-title", (document) => document.byName("title")[0]?.text],
    ["unique-description", (document) => document.meta("description")],
  ]) {
    const seen = new Map();
    for (const [address, document] of pages) {
      const value = read(document);
      if (value && seen.has(value)) {
        problems.push(error(rule, address, `is the same as on ${seen.get(value)}`));
      }
      seen.set(value, address);
    }
  }
  return problems;
}

function legalProblems({ site, pages }) {
  const required = [site.legal.privacy_page, site.legal.notice_page];
  return [...pages].flatMap(([address, document]) => {
    const links = new Set(document.byName("a").map((anchor) => anchor.attrs.href));
    return required
      .filter((path) => !links.has(path))
      .map((path) => error("legal-links", address, `does not link to ${path}`));
  });
}

function linkProblems({ site, pages, files }) {
  const served = new Set(files.map((file) => addressOf(file.path)));
  const check = (address, target) => {
    const url = URL.parse(target, `${site.site.url}${address}`);
    if (!url) {
      return `has an invalid link: ${target}`;
    }
    if (!url.protocol.startsWith("http") || url.origin !== site.site.url) {
      return url.protocol === "http:" ? `links to ${target} without HTTPS` : undefined;
    }
    const path = decodePath(url.pathname);
    if (path === undefined || !served.has(path)) {
      return `links to ${target}, which does not exist`;
    }
    const anchor = decodePath(url.hash.slice(1));
    const exists = !anchor || !pages.has(path) || pages.get(path).ids.has(anchor);
    return exists ? undefined : `links to ${target}, but nothing there has that id`;
  };
  return [...pages].flatMap(([address, document]) => {
    const targets = [
      ...document.byName("a").map((anchor) => anchor.attrs.href),
      ...resourceUrls(document).filter((url) => !url.startsWith("data:")),
    ].filter((target) => target !== undefined);
    return [...new Set(targets)]
      .map((target) => check(address, target))
      .filter(Boolean)
      .map((detail) => error("link", address, detail));
  });
}

function decodePath(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    return undefined;
  }
}

function weightProblems({ files, contents }) {
  const problems = [];
  for (const { path, size } of files) {
    const budget = BUDGETS.find((candidate) => candidate.matches.test(path));
    const weight = budget ? gzipSync(contents.get(path)).length : 0;
    if (budget && weight > budget.limit) {
      const detail = `${budget.kind} weighs ${Math.ceil(weight / KB)} KB compressed; the limit is ${budget.limit / KB} KB`;
      problems.push(error("weight", `/${path}`, detail));
    }
    if (/\.(?:avif|gif|jpe?g|png|webp)$/i.test(path) && size > LARGE_IMAGE) {
      const detail = `image weighs ${Math.ceil(size / KB)} KB; keep it under ${LARGE_IMAGE / KB} KB`;
      problems.push({ rule: "image-weight", level: "warning", page: `/${path}`, detail });
    }
  }
  return problems;
}

/**
 * Checks the pages against each other and against site.yaml.
 * `pages` maps each address to its document; `contents` maps each text file to its bytes.
 */
export const siteProblems = (context) =>
  [structureProblems, uniquenessProblems, legalProblems, linkProblems, weightProblems].flatMap((rule) =>
    rule(context),
  );
