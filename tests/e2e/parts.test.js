import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

const ORIGIN = "https://parts.example";
const FRAME = (colour) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><path fill="${colour}" d="M0 0h8v8H0z"/></svg>`;
const SCENE = `export const create = (canvas) => {
  const context = canvas.getContext("2d");
  return {
    resize: (width, height) => { canvas.width = width; canvas.height = height; },
    draw: (seconds) => { globalThis.drawn = (globalThis.drawn ?? 0) + 1; context.fillRect(0, 0, seconds, 9); },
  };
};`;

let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.WEBMIA_CHROMIUM,
    args: ["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
});
after(() => browser.close());

/** Opens a page that uses one of the skill's parts, served as the build would serve it. */
async function open({ body, script, css = "", reducedMotion = "no-preference", scene = SCENE }) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, reducedMotion });
  await page.route("**/*", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") {
      const html = `<!doctype html><style>body { margin: 0; } ${css}</style>${body}<script type="module">${script}</script>`;
      return route.fulfill({ contentType: "text/html", body: html });
    }
    if (path === "/scene.js") {
      return scene ? route.fulfill({ contentType: "text/javascript", body: scene }) : route.abort();
    }
    if (path.endsWith(".png")) {
      const canvas = await browser.newPage();
      await canvas.setContent(`<style>body{margin:0}</style>${FRAME(path.slice(1, -4))}`);
      const image = await canvas.locator("svg").screenshot();
      await canvas.close();
      return route.fulfill({ contentType: "image/png", body: image });
    }
    const source = await readFile(new URL(`../../skills/astro-build/parts${path}`, import.meta.url), "utf8");
    return route.fulfill({ contentType: "text/javascript", body: stripTypeScriptTypes(source) });
  });
  await page.goto(ORIGIN);
  return page;
}

const property = (page, selector, name) =>
  page.locator(selector).evaluate((element, asked) => Number(element.style.getPropertyValue(asked)), name);

test("a range moves its scene with the keyboard, smoothly or at once", async () => {
  const body =
    '<figure data-range><input type="range" min="0" max="10" value="5" aria-label="Turn"></figure>';
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const page = await open({ body, script: 'import "/range.ts";', reducedMotion });
    assert.equal(await property(page, "figure", "--value"), 0.5);
    await page.locator("input").press("End");
    await page.waitForFunction(
      () => document.querySelector("figure").style.getPropertyValue("--value") === "1.0000",
    );
    await page.close();
  }
});

test("a scene knows where the pointer is, and rests in the centre", async () => {
  const setup = {
    body: '<section data-pointer class="scene"></section>',
    css: ".scene { height: 600px; }",
    script: 'import "/pointer.ts"; globalThis.ready = true;',
  };
  const page = await open(setup);
  await page.waitForFunction(() => globalThis.ready);
  await page.mouse.move(800 - 1, 1);
  await page.waitForFunction(
    () => Number(document.querySelector("section").style.getPropertyValue("--x")) > 0.9,
  );
  assert.ok((await property(page, "section", "--y")) < -0.9);
  await page.close();
  const still = await open({ ...setup, reducedMotion: "reduce" });
  await still.waitForFunction(() => globalThis.ready);
  await still.mouse.move(700, 10);
  assert.equal(await still.locator("section").getAttribute("style"), null);
  await still.close();
});

test("a sequence follows the scroll and keeps its picture until it can", async () => {
  const urls = ["/red.png", "/lime.png", "/blue.png"];
  const setup = {
    body: `<section data-frames='${JSON.stringify(urls)}'><div class="pinned"><canvas></canvas></div></section>`,
    css: "section { height: 3000px; } .pinned { position: sticky; top: 0; }",
    script: 'import "/frames.ts"; globalThis.ready = true;',
  };
  const page = await open(setup);
  const shows = (frame) =>
    page.waitForFunction((wanted) => document.querySelector("section").dataset.frame === wanted, frame);
  await shows("0");
  await page.evaluate(() => scrollTo(0, 1200));
  await shows("1");
  await page.evaluate(() => scrollTo(0, 3000));
  await shows("2");
  const colour = await page
    .locator("canvas")
    .evaluate((canvas) => [...canvas.getContext("2d").getImageData(2, 2, 1, 1).data]);
  assert.deepEqual(colour, [0, 0, 255, 255]);
  await page.close();
  const still = await open({ ...setup, reducedMotion: "reduce" });
  await still.waitForFunction(() => globalThis.ready);
  assert.equal(await still.locator("section").getAttribute("data-frame"), null);
  await still.close();
});

test("a real-time scene starts when it is near, rests out of sight and leaves the picture if it fails", async () => {
  const setup = {
    body: '<div class="gap"></div><div class="stage"><canvas></canvas></div><div class="gap"></div>',
    css: ".gap { height: 3000px; } .stage { height: 400px; }",
    script: `import { openStage } from "/stage.ts";
      openStage(document.querySelector(".stage"), () => import("/scene.js")); globalThis.ready = true;`,
  };
  const page = await open(setup);
  await page.waitForFunction(() => globalThis.ready);
  assert.equal(await page.evaluate(() => globalThis.drawn), undefined);
  await page.evaluate(() => scrollTo(0, 2900));
  await page.waitForFunction(() => globalThis.drawn > 2);
  assert.equal(await page.locator(".stage").getAttribute("data-live"), "");
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(200);
  const drawn = await page.evaluate(() => globalThis.drawn);
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => globalThis.drawn), drawn);
  await page.close();
  for (const change of [{ scene: null }, { reducedMotion: "reduce" }]) {
    const failed = await open({ ...setup, ...change });
    await failed.waitForFunction(() => globalThis.ready);
    await failed.evaluate(() => scrollTo(0, 2900));
    await failed.waitForTimeout(300);
    assert.equal(await failed.locator(".stage").getAttribute("data-live"), null);
    await failed.close();
  }
});
