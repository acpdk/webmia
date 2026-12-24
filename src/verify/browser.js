/** Attack: tests/e2e/site.test.js */
import { mkdir, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import axe from "axe-core";
import { chromium } from "playwright-core";
import { within } from "../deadline.js";
import { missingTool, WebmiaError } from "../envelope.js";
import { SECURITY_HEADERS } from "../headers.js";
import { readDocument } from "./document.js";
import { firstSightProblems, scriptedTextProblems } from "./first-sight.js";
import { layoutProblems } from "./layout.js";
import { firstScreenProblems } from "./look.js";
import { mouldProblems } from "./mould.js";
import { pieceProblems, readingProblems } from "./reading.js";
import { movedProblems, shapeProblems } from "./shape.js";
import { addressOf } from "./site-rules.js";

/** Each version of Playwright looks for its own build of Chromium. */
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
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".gltf": "model/gltf+json",
  ".glb": "model/gltf-binary",
};
/** Chromium warms up connections by itself, before any request can be intercepted. */
const OFFLINE = ["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND"];
const LOAD_TIMEOUT = 30_000;
const QUIET_TIMEOUT = 3_000;
const QUIET_TIME = 500;
const PAGE_TIMEOUT = 150_000;
const PICTURES_TIMEOUT = 2000;
const MAX_SCREENS = 20;
const PAGES_AT_ONCE = 2;
const MEGABYTE = 1024 * 1024;
/** This project's own limit. */
const PAGE_LIMIT = 2 * MEGABYTE;

/** Each screen is also narrowed to a width where layouts tend to break. */
const VIEWPORTS = [
  { name: "mobile", viewport: { width: 360, height: 740 }, others: [{ width: 320, height: 640 }] },
  {
    name: "desktop",
    viewport: { width: 1440, height: 900 },
    /** The first is also this desktop with everything at twice its size. */
    others: [
      { width: 720, height: 450 },
      { width: 960, height: 900 },
      { width: 1920, height: 1080 },
      { width: 2560, height: 1300 },
    ],
  },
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
async function serveFromDist(context, { origin, dist, files, foreign, received }) {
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
    const body = shown ? await readFile(shown) : Buffer.alloc(0);
    received.set(url.pathname, body.length);
    await route.fulfill({
      status: file ? 200 : 404,
      headers: {
        ...SECURITY_HEADERS,
        "Content-Type": TYPES[extname(shown ?? "")] ?? "application/octet-stream",
      },
      body,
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

/** A page is all it downloads down to its end, pictures and films included. */
function weightProblems(address, received, viewport) {
  const total = [...received.values()].reduce((sum, bytes) => sum + bytes, 0);
  const megabytes = (total / MEGABYTE).toFixed(1);
  const detail = `downloads ${megabytes} MB at ${viewport.width} px; the limit is ${PAGE_LIMIT / MEGABYTE} MB`;
  return total > PAGE_LIMIT ? [error("page-weight", address, detail)] : [];
}

/** Runs axe, which is added after the page has loaded, so the page cannot replace it. */
async function accessibilityProblems(address, page) {
  await page.evaluate(axe.source);
  const { violations } = await page.evaluate((tags) => globalThis.axe.run({ runOnly: tags }), AXE_TAGS);
  return violations.map((violation) =>
    error("axe", address, `${violation.help} (${violation.id}): ${violation.nodes[0].target.join(" ")}`),
  );
}

/** Notes what fails while the page is open. A file that does not load is reported once, with its address. */
function listen(page, address, problems) {
  page.on("response", (response) => {
    if (response.status() >= 400 && URL.parse(response.url())?.pathname !== address) {
      const path = URL.parse(response.url())?.pathname;
      problems.push(error("missing-file", address, `asks for ${path}, which answers ${response.status()}`));
    }
  });
  page.on("pageerror", (cause) => problems.push(error("script-error", address, cause.message)));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      problems.push(error("console", address, message.text()));
    }
  });
}

/** Playwright's "networkidle" happens once, often before a long page has been scrolled to its end. */
function networkOf(page) {
  let pending = 0;
  let changed = Date.now();
  const count = (step) => () => {
    pending += step;
    changed = Date.now();
  };
  page.on("request", count(1));
  page.on("requestfinished", count(-1));
  page.on("requestfailed", count(-1));
  return async function quiet() {
    const start = Date.now();
    changed = start;
    while (Date.now() - start < QUIET_TIMEOUT && (pending > 0 || Date.now() - changed < QUIET_TIME)) {
      await pause(50);
    }
  };
}

/** Loads the page and goes down to its end screen by screen, as late pictures only load when they are near. */
async function visit(page, url) {
  const quiet = networkOf(page);
  await page.goto(url, { waitUntil: "load", timeout: LOAD_TIMEOUT });
  await page.evaluate(async () => {
    for (let top = 0; top < document.documentElement.scrollHeight; top += innerHeight) {
      scrollTo({ top, behavior: "instant" });
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 20)));
    }
  });
  await quiet();
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
}

/** After a change of size or of a control, waits until its pictures can be drawn and its transitions end. */
async function picturesReady(page) {
  await page.evaluate(async (longest) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await Promise.race([
      Promise.allSettled([
        ...[...document.images].filter((image) => image.checkVisibility()).map((image) => image.decode()),
        ...document
          .getAnimations()
          .filter((animation) => animation instanceof CSSTransition)
          .map(({ finished }) => finished),
      ]),
      new Promise((done) => setTimeout(done, longest)),
    ]);
  }, PICTURES_TIMEOUT);
}

/** "_" cannot be part of a page's path, so two pages never share a file. */
const screenshotName = (address) =>
  address === "/" ? "_home" : address.replace(/^\/|\/$|\.html$/g, "").replaceAll("/", "_");

/** A long page in one picture hides faults, so each screen is also saved as people see it. */
async function captureScreens(page, height, path) {
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const count = Math.min(Math.ceil(total / height), MAX_SCREENS);
  for (let screen = 0; screen < count; screen += 1) {
    await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), screen * height);
    await picturesReady(page);
    await page.screenshot({ path: `${path}-${String(screen + 1).padStart(2, "0")}.png` });
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
}

/** What a page says to who has just arrived, and to who reads it without running its scripts. */
async function meaningProblems(address, page, { about, dist, files }) {
  const file = files.find(({ path }) => addressOf(path) === address);
  const html = readDocument(await readFile(join(dist, file.path), "utf8"));
  return [
    ...(address === "/" ? await firstSightProblems(address, page, about) : []),
    ...(await scriptedTextProblems(address, page, { html, language: about.language })),
  ];
}

async function checkPage(
  browser,
  { address, viewport, others, name, screenshots, pictureLevel, about, ...source },
) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce", serviceWorkers: "block" });
  const foreign = new Set();
  const received = new Map();
  const problems = [];
  await serveFromDist(context, { ...source, foreign, received });
  const page = await context.newPage();
  listen(page, address, problems);
  try {
    await visit(page, source.origin + address);
    problems.push(
      ...(await accessibilityProblems(address, page)),
      ...(await layoutProblems(address, page)),
      ...(await pieceProblems(address, page)),
      ...(await shapeProblems(address, page)),
      ...(await readingProblems(address, page, { isPhone: name === "mobile" })),
      ...(name === "desktop" && address === "/" ? await mouldProblems(address, page) : []),
      ...(pictureLevel && address === "/" ? await firstScreenProblems(address, page, pictureLevel) : []),
      ...(about && name === "mobile" ? await meaningProblems(address, page, { ...source, about }) : []),
      ...(await privacyProblems(address, page, context, foreign)),
      ...weightProblems(address, received, viewport),
    );
    const screenshot = join(screenshots, `${screenshotName(address)}-${name}.png`);
    await picturesReady(page);
    await page.screenshot({ path: screenshot, fullPage: true });
    const screens = join(screenshots, "screens", `${screenshotName(address)}-${name}`);
    await captureScreens(page, viewport.height, screens);
    for (const size of others) {
      await page.setViewportSize(size);
      await picturesReady(page);
      await page.screenshot({ path: `${screens}-${size.width}.png` });
      problems.push(
        ...(await layoutProblems(address, page)),
        ...(await pieceProblems(address, page)),
        ...(await shapeProblems(address, page)),
      );
    }
    await page.setViewportSize(viewport);
    await picturesReady(page);
    const look = async () => [
      ...(await layoutProblems(address, page)),
      ...(await shapeProblems(address, page)),
    ];
    problems.push(...(await movedProblems(page, { look, screens, known: problems, ready: picturesReady })));
    return { problems, screenshot };
  } catch (cause) {
    problems.push(error("page-failed", address, cause.message.split("\n")[0]));
    return { problems };
  } finally {
    await context.close();
  }
}

/** The other checks ask for less motion, to be repeatable. This one lets films, scenes and sequences run. */
async function movingProblems(browser, { address, viewport, ...source }) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const foreign = new Set();
  const received = new Map();
  const problems = [];
  await serveFromDist(context, { ...source, foreign, received });
  const page = await context.newPage();
  listen(page, address, problems);
  try {
    await visit(page, source.origin + address);
    problems.push(
      ...(await privacyProblems(address, page, context, foreign)),
      ...weightProblems(address, received, viewport),
    );
  } catch (cause) {
    problems.push(error("page-failed", address, cause.message.split("\n")[0]));
  } finally {
    await context.close();
  }
  return { problems };
}

/** Opens every page on a phone and a desktop screen. Returns problems and screenshot paths. */
export async function browserProblems({
  origin,
  dist,
  files,
  addresses,
  screenshots,
  pictureLevel,
  about,
  pageTimeout = PAGE_TIMEOUT,
}) {
  const browser = await launch();
  const results = [];
  try {
    await rm(screenshots, { recursive: true, force: true });
    await mkdir(screenshots, { recursive: true });
    const waiting = [...addresses.entries()];
    const check = async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        const [order, address] = next;
        const sizes = VIEWPORTS.map((size) =>
          checkPage(browser, { ...size, address, screenshots, pictureLevel, about, origin, dist, files }),
        );
        const moving = VIEWPORTS.map(({ viewport }) =>
          movingProblems(browser, { viewport, address, origin, dist, files }),
        );
        const checked = within(
          pageTimeout,
          Promise.all([...sizes, ...moving]),
          `it did not finish in ${pageTimeout / 1000} s: something in it never stops, or this computer is busy; try once more with nothing else running`,
        );
        results[order] = await checked.catch((cause) => {
          waiting.length = 0;
          throw new WebmiaError(`${address} could not be checked: ${cause.message}`, { cause });
        });
      }
    };
    await Promise.all(Array.from({ length: PAGES_AT_ONCE }, check));
  } finally {
    await browser.close();
  }
  return {
    problems: withoutRepeats(results.flat().flatMap((result) => result.problems)),
    screenshots: results
      .flat()
      .map((result) => result.screenshot)
      .filter(Boolean),
  };
}

const withoutRepeats = (problems) => [
  ...new Map(problems.map((problem) => [JSON.stringify(problem), problem])).values(),
];
