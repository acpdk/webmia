import { mkdir, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import axe from "axe-core";
import { chromium } from "playwright-core";
import { within } from "../deadline.js";
import { missingTool, WebmiaError } from "../envelope.js";
import { SECURITY_HEADERS } from "../headers.js";
import { addressOf } from "./site-rules.js";

// Each version of Playwright looks for its own build of Chromium.
const PLAYWRIGHT = createRequire(import.meta.url)("playwright-core/package.json").version;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
};
// Chromium warms up connections by itself, before any request can be intercepted.
const OFFLINE = ["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND"];
const LOAD_TIMEOUT = 30_000;
const QUIET_TIMEOUT = 3_000;
const PAGE_TIMEOUT = 90_000;

const VIEWPORTS = [
  { name: "mobile", viewport: { width: 360, height: 740 } },
  { name: "desktop", viewport: { width: 1440, height: 900 } },
];
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const error = (rule, page, detail) => ({ rule, level: "error", page, detail });

async function launch() {
  const executablePath = process.env.WEBMIA_CHROMIUM || undefined;
  return chromium.launch({ executablePath, args: OFFLINE }).catch((cause) => {
    throw missingTool(`Chromium could not start: ${cause.message.split("\n")[0]}`, [
      `npx playwright-core@${PLAYWRIGHT} install chromium`,
      "Or set WEBMIA_CHROMIUM to the path of an installed Chromium.",
    ]);
  });
}

/**
 * Answers every request of the page from dist/, at the site's real address and with its real headers,
 * so cookies and the security policy behave as they will online. Nothing reaches the network.
 */
async function serveFromDist(context, { origin, dist, files, foreign }) {
  const served = new Map(files.map((file) => [addressOf(file.path), join(dist, file.path)]));
  await context.route("**/*", async (route) => {
    const url = URL.parse(route.request().url());
    if (url?.origin !== origin) {
      foreign.add(url?.host || route.request().url());
      await route.abort();
      return;
    }
    const file = served.get(url.pathname) ?? served.get(encodeURI(url.pathname));
    const shown = file ?? served.get("/404.html");
    await route.fulfill({
      status: file ? 200 : 404,
      headers: {
        ...SECURITY_HEADERS,
        "Content-Type": TYPES[extname(shown ?? "")] ?? "application/octet-stream",
      },
      body: shown ? await readFile(shown) : "",
    });
  });
}

/** Everything the page left behind or asked for that the privacy baseline forbids. */
async function privacyProblems(address, page, context, foreign) {
  const stored = await page.evaluate(async () => [
    ...Object.keys(localStorage),
    ...Object.keys(sessionStorage),
    ...(await indexedDB.databases()).map((database) => database.name),
    ...(await caches.keys()),
    ...(await Array.fromAsync((await navigator.storage.getDirectory()).keys())),
  ]);
  const cookies = await context.cookies();
  return [
    ...cookies.map((cookie) => error("cookies", address, `sets the cookie ${cookie.name}`)),
    ...stored.map((key) => error("storage", address, `stores ${key} in the browser`)),
    ...[...foreign].map((host) => error("third-party", address, `asks ${host} for data`)),
  ];
}

async function layoutProblems(address, page, viewport) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  return overflow > 0
    ? [error("overflow", address, `is ${overflow} px wider than the screen at ${viewport.width} px`)]
    : [];
}

async function accessibilityProblems(address, page) {
  // Added after the page has loaded, so the page cannot replace it.
  await page.evaluate(axe.source);
  const { violations } = await page.evaluate((tags) => globalThis.axe.run({ runOnly: tags }), AXE_TAGS);
  return violations.map((violation) =>
    error("axe", address, `${violation.help} (${violation.id}): ${violation.nodes[0].target.join(" ")}`),
  );
}

function listen(page, address, problems) {
  page.on("response", (response) => {
    if (response.status() >= 400 && URL.parse(response.url())?.pathname !== address) {
      const path = URL.parse(response.url())?.pathname;
      problems.push(error("missing-file", address, `asks for ${path}, which answers ${response.status()}`));
    }
  });
  page.on("pageerror", (cause) => problems.push(error("script-error", address, cause.message)));
  page.on("console", (message) => {
    // The response listener reports these with their address.
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      problems.push(error("console", address, message.text()));
    }
  });
}

/** Loads the page, reaches its end and gives late scripts a moment to act. */
async function visit(page, url) {
  await page.goto(url, { waitUntil: "load", timeout: LOAD_TIMEOUT });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForLoadState("networkidle", { timeout: QUIET_TIMEOUT }).catch(() => undefined);
  await page.evaluate(() => window.scrollTo(0, 0));
}

// "_" cannot be part of a page's path, so two pages never share a file.
const screenshotName = (address) =>
  address === "/" ? "_home" : address.replace(/^\/|\/$|\.html$/g, "").replaceAll("/", "_");

async function checkPage(browser, { address, viewport, name, screenshots, ...source }) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce", serviceWorkers: "block" });
  const foreign = new Set();
  const problems = [];
  await serveFromDist(context, { ...source, foreign });
  const page = await context.newPage();
  listen(page, address, problems);
  try {
    await visit(page, source.origin + address);
    problems.push(
      ...(await accessibilityProblems(address, page)),
      ...(await layoutProblems(address, page, viewport)),
      ...(await privacyProblems(address, page, context, foreign)),
    );
    const screenshot = join(screenshots, `${screenshotName(address)}-${name}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
    return { problems, screenshot };
  } catch (cause) {
    problems.push(error("page-failed", address, cause.message.split("\n")[0]));
    return { problems };
  } finally {
    await context.close();
  }
}

/** Opens every page on a phone and a desktop screen. Returns problems and screenshot paths. */
export async function browserProblems({
  origin,
  dist,
  files,
  addresses,
  screenshots,
  pageTimeout = PAGE_TIMEOUT,
}) {
  const browser = await launch();
  const results = [];
  try {
    await rm(screenshots, { recursive: true, force: true });
    await mkdir(screenshots, { recursive: true });
    for (const address of addresses) {
      const sizes = VIEWPORTS.map((size) =>
        checkPage(browser, { ...size, address, screenshots, origin, dist, files }),
      );
      const checked = within(pageTimeout, Promise.all(sizes), "it keeps the browser busy without end");
      results.push(
        ...(await checked.catch((cause) => {
          throw new WebmiaError(`${address} could not be checked: ${cause.message}`, { cause });
        })),
      );
    }
  } finally {
    await browser.close();
  }
  return {
    problems: withoutRepeats(results.flatMap((result) => result.problems)),
    screenshots: results.map((result) => result.screenshot).filter(Boolean),
  };
}

const withoutRepeats = (problems) => [
  ...new Map(problems.map((problem) => [JSON.stringify(problem), problem])).values(),
];
