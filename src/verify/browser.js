import { mkdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import axe from "axe-core";
import { chromium } from "playwright-core";
import { missingTool } from "../envelope.js";
import { serve } from "./server.js";

// Each version of Playwright looks for its own build of Chromium.
const PLAYWRIGHT = createRequire(import.meta.url)("playwright-core/package.json").version;

const VIEWPORTS = [
  { name: "mobile", viewport: { width: 360, height: 740 } },
  { name: "desktop", viewport: { width: 1440, height: 900 } },
];
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const error = (rule, page, detail) => ({ rule, level: "error", page, detail });

async function launch() {
  const executablePath = process.env.WEBMIA_CHROMIUM || undefined;
  return chromium.launch({ executablePath }).catch((cause) => {
    throw missingTool(`Chromium could not start: ${cause.message.split("\n")[0]}`, [
      `npx playwright-core@${PLAYWRIGHT} install chromium`,
      "Or set WEBMIA_CHROMIUM to the path of an installed Chromium.",
    ]);
  });
}

/** Everything the page left behind or asked for that the privacy baseline forbids. */
async function privacyProblems(address, page, context, foreignRequests) {
  const stored = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
  const cookies = await context.cookies();
  return [
    ...cookies.map((cookie) => error("cookies", address, `sets the cookie ${cookie.name}`)),
    ...stored.map((key) => error("storage", address, `stores ${key} in the browser`)),
    ...[...foreignRequests].map((host) => error("third-party", address, `asks ${host} for data`)),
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
  const { violations } = await page.evaluate((tags) => globalThis.axe.run({ runOnly: tags }), AXE_TAGS);
  return violations.map((violation) =>
    error("axe", address, `${violation.help} (${violation.id}): ${violation.nodes[0].target.join(" ")}`),
  );
}

async function checkPage(browser, { origin, address, viewport, name, screenshots }) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
  await context.addInitScript(axe.source);
  const page = await context.newPage();
  const foreign = new Set();
  const problems = [];
  page.on("request", (request) => {
    const url = URL.parse(request.url());
    if (url?.protocol !== "data:" && url?.protocol !== "blob:" && url?.origin !== origin) {
      foreign.add(url?.host ?? request.url());
    }
  });
  page.on("pageerror", (cause) => problems.push(error("script-error", address, cause.message)));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.url() !== origin + address) {
      const path = URL.parse(response.url())?.pathname;
      problems.push(error("missing-file", address, `asks for ${path}, which answers ${response.status()}`));
    }
  });
  page.on("console", (message) => {
    // The response listener reports these with their address.
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      problems.push(error("console", address, message.text()));
    }
  });
  try {
    await page.goto(origin + address, { waitUntil: "networkidle", timeout: 30_000 });
    problems.push(
      ...(await accessibilityProblems(address, page)),
      ...(await layoutProblems(address, page, viewport)),
      ...(await privacyProblems(address, page, context, foreign)),
    );
    const slug = address.replace(/^\/|\/$|\.html$/g, "").replaceAll("/", "-") || "home";
    const screenshot = join(screenshots, `${slug}-${name}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
    return { problems, screenshot };
  } finally {
    await context.close();
  }
}

/** Opens every page on a phone and a desktop screen. Returns problems and screenshot paths. */
export async function browserProblems({ dist, files, addresses, screenshots }) {
  const browser = await launch();
  const server = await serve(dist, files);
  const results = [];
  try {
    await rm(screenshots, { recursive: true, force: true });
    await mkdir(screenshots, { recursive: true });
    for (const address of addresses) {
      const sizes = VIEWPORTS.map((size) =>
        checkPage(browser, { ...size, origin: server.origin, address, screenshots }),
      );
      results.push(...(await Promise.all(sizes)));
    }
  } finally {
    await browser.close();
    await server.close();
  }
  return {
    problems: withoutRepeats(results.flatMap((result) => result.problems)),
    screenshots: results.map((result) => result.screenshot),
  };
}

const withoutRepeats = (problems) => [
  ...new Map(problems.map((problem) => [JSON.stringify(problem), problem])).values(),
];
