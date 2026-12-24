/** Attack: tests/fuzz/pages.test.js */
import { gzipSync } from "node:zlib";
import { headersFile } from "../headers.js";
import { legalPageProblems } from "../legal/index.js";
import { oneLine } from "./document.js";
import { factProblems } from "./facts.js";
import { findableProblems } from "./findable.js";
import { draftProblems } from "./look.js";
import { resourceUrls } from "./rules.js";

const KB = 1024;
const SCRIPT = /\.m?js$/;
/** Enough for a 3D library and its scene, once the page can already be read and used. */
const LATER_SCRIPT = { kind: "JavaScript loaded later", limit: 200 * KB };
const STATIC_IMPORT = /\b(?:import|from)\s*["']([^"']+)["']/g;
const EARLY = /(?:^|\s)(?:module)?preload(?:\s|$)/i;
const BUDGETS = [
  { kind: "HTML", limit: 40 * KB, matches: /\.html$/ },
  { kind: "JavaScript", limit: 20 * KB, matches: SCRIPT },
  { kind: "CSS", limit: 20 * KB, matches: /\.css$/ },
];
const PUBLISHABLE =
  /\.(?:html|css|m?js|json|svg|png|jpe?g|webp|avif|gif|ico|woff2?|txt|xml|webmanifest|pdf|mp4|webm|mp3|ogg|vtt|gltf|glb|bin)$/;
const OWN_FOLDERS = new Set(["_astro", ".well-known"]);
const TRACKING_APIS =
  /document\.cookie|\b(?:cookieStore|localStorage|sessionStorage|indexedDB|RTCPeerConnection|serviceWorker|getDirectory)\b|\bcaches\.open/g;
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
    if (document.byName("title")[0]?.text !== oneLine(page.title)) {
      problems.push(error("site-title", address, `<title> must be the one in site.yaml: ${page.title}`));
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
    /** The standard keeps "top" for the start of the page. */
    const exists = !anchor || /^top$/i.test(anchor) || !pages.has(path) || pages.get(path).ids.has(anchor);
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

/** A form must send to the site itself, and a site of files answers no form that posts. */
function formProblems({ site, pages }) {
  return [...pages].flatMap(([address, document]) =>
    document.elements
      .map(({ name, attrs }) => (name === "form" ? attrs.action : attrs.formaction))
      .filter((target) => target && URL.parse(target, site.site.url)?.origin !== site.site.url)
      .map((target) =>
        error("form-action", address, `sends a form to ${target}, which the security policy blocks`),
      ),
  );
}

function decodePath(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    // Discarded: a path that cannot be decoded leads nowhere, and the caller reports the link.
    return undefined;
  }
}

/** The scripts that a page asks for at once: those in its HTML and what they import, not import(). */
function firstScripts({ site, pages, contents }) {
  const first = new Set();
  const follow = (reference, from) => {
    const path = decodePath(URL.parse(reference, from)?.pathname.slice(1) ?? "");
    if (!path || first.has(path) || !SCRIPT.test(path) || !contents.has(path)) {
      return;
    }
    first.add(path);
    for (const [, next] of contents.get(path).toString("utf8").matchAll(STATIC_IMPORT)) {
      follow(next, `${site.site.url}/${path}`);
    }
  };
  for (const [address, document] of pages) {
    for (const script of document.byName("script")) {
      follow(script.attrs.src ?? "", site.site.url + address);
    }
    for (const link of document.byName("link").filter(({ attrs }) => EARLY.test(attrs.rel))) {
      follow(link.attrs.href ?? "", site.site.url + address);
    }
  }
  return first;
}

function weightProblems({ site, pages, files, contents }) {
  const problems = [];
  const first = firstScripts({ site, pages, contents });
  for (const { path, size } of files) {
    const isLater = SCRIPT.test(path) && !first.has(path);
    const budget = isLater ? LATER_SCRIPT : BUDGETS.find((candidate) => candidate.matches.test(path));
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

/** An invented business must never be taken for a real one. */
function exampleProblems({ site, pages }) {
  const isMarked = (document) =>
    document.elements.some(({ attrs, text }) => attrs["data-example"] !== undefined && text !== "");
  return site.content === "example"
    ? [...pages]
        .filter(([, document]) => !isMarked(document))
        .map(([address]) => error("example-notice", address, "does not say that the site is an example"))
    : [];
}

/** This project's own limit: a shorter page rarely answers the question it exists for. */
const FEWEST_WORDS = 80;

const wordsIn = (text, language) =>
  [...new Intl.Segmenter(language, { granularity: "word" }).segment(text)].filter(
    ({ isWordLike }) => isWordLike,
  ).length;

/** What a complete site has and a hurried one forgets. Only warnings: a person may want it so. */
function completenessProblems({ site, pages }) {
  const warning = (rule, page, detail) => ({ rule, level: "warning", page, detail });
  const thin = [...pages]
    .filter(([address]) => address !== ERROR_PAGE)
    .map(([address, document]) => [
      address,
      wordsIn(document.byName("main")[0]?.text ?? "", site.site.language),
    ])
    .filter(([, words]) => words < FEWEST_WORDS)
    .map(([address, words]) =>
      warning("thin-page", address, `has ${words} words; does it answer its question?`),
    );
  const isShared = pages.get("/")?.meta("og:image");
  return isShared
    ? thin
    : [
        ...thin,
        warning("share-image", "/", "has no picture for shared links: add public/share.jpg, 1200 by 630"),
      ];
}

/** Files a host could run, or read as its own settings, never go online by accident. */
function fileProblems({ site, files }) {
  const ownHeaders = headersFile(site.deploy.target)?.path;
  return files
    .filter(({ path }) => path !== ownHeaders && !isPublishable(path))
    .map(({ path }) => error("file-type", `/${path}`, "is not a kind of file a static site publishes"));
}

function isPublishable(path) {
  const [first, ...rest] = path.split("/");
  const names = OWN_FOLDERS.has(first) && rest.length > 0 ? rest : [first, ...rest];
  return PUBLISHABLE.test(path) && !names.some((name) => /^[._]/.test(name));
}

/** Scripts must not use what could follow a visitor, even if the page looks clean when it loads. */
function trackingProblems({ contents }) {
  return [...contents]
    .filter(([path]) => /\.m?js$/.test(path))
    .flatMap(([path, content]) => {
      const found = new Set(content.toString("utf8").match(TRACKING_APIS) ?? []);
      return [...found].map((name) => error("tracking-code", `/${path}`, `uses ${name}`));
    });
}

/** Styles can load from other servers too, and only when someone hovers or prints. */
function styleProblems({ site, contents }) {
  return [...contents]
    .filter(([path]) => path.endsWith(".css"))
    .flatMap(([path, content]) => {
      const styles = content
        .toString("utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/url\(\s*(["']?)data:[\s\S]*?\1\s*\)/gi, "");
      return (styles.match(/(?:https?:)?\/\/[^\s"')]+/gi) ?? [])
        .filter((url) => URL.parse(url, site.site.url)?.origin !== site.site.url)
        .map((url) => error("third-party", `/${path}`, `loads ${url} from another server`));
    });
}

const RULES = [
  structureProblems,
  uniquenessProblems,
  legalProblems,
  legalPageProblems,
  factProblems,
  draftProblems,
  exampleProblems,
  completenessProblems,
  findableProblems,
  linkProblems,
  formProblems,
  weightProblems,
  fileProblems,
  trackingProblems,
  styleProblems,
];

/**
 * Checks the pages against each other and against site.yaml.
 * `pages` maps each address to its document; `contents` maps each text file to its bytes.
 */
export const siteProblems = (context) => RULES.flatMap((rule) => rule(context));
