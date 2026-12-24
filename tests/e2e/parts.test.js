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
    if (path.endsWith(".gif")) {
      return route.abort();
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

const RANGE = '<figure data-range><input type="range" min="0" max="10" value="5" aria-label="Turn"></figure>';
const styleIs = (page, selector, name, value) =>
  page.waitForFunction(
    ([wanted, property, expected]) =>
      Number(document.querySelector(wanted).style.getPropertyValue(property)) === expected,
    [selector, name, value],
  );

test("a range moves its scene with the keyboard, smoothly or at once", async () => {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const page = await open({ body: RANGE, script: 'import "/range.ts";', reducedMotion });
    await styleIs(page, "figure", "--value", 0.5);
    await page.locator("figure").evaluate((figure) => {
      globalThis.values = [];
      const note = () => globalThis.values.push(Number(figure.style.getPropertyValue("--value")));
      new MutationObserver(note).observe(figure, { attributes: true });
    });
    await page.locator("input").press("End");
    await styleIs(page, "figure", "--value", 1);
    const values = await page.evaluate(() => globalThis.values);
    assert.equal(values.length > 3, reducedMotion === "no-preference", String(values));
    await page.close();
  }
});

test("a range keeps its place when people come back to the page", async () => {
  const page = await open({ body: RANGE, script: 'import "/range.ts";' });
  await page.locator("input").press("End");
  await page.goto(`${ORIGIN}/red.png`);
  await page.goBack();
  assert.equal(await page.locator("input").inputValue(), "10");
  await styleIs(page, "figure", "--value", 1);
  await page.close();
});

test("a movement never starts backwards", async () => {
  const script = `import { glide } from "/glide.ts";
    globalThis.values = [];
    const move = glide(0, (value) => globalThis.values.push(value));
    addEventListener("scroll", () => {
      for (const end = performance.now() + 8; performance.now() < end; ) {}
      move(1);
    });
    globalThis.ready = true;`;
  const page = await open({ body: '<div style="height: 3000px"></div>', script });
  await page.waitForFunction(() => globalThis.ready);
  await page.evaluate(() => scrollTo(0, 500));
  await page.waitForFunction(() => globalThis.values.at(-1) === 1);
  assert.equal(await page.evaluate(() => Math.min(...globalThis.values)), 0);
  await page.close();
});

test("a scene knows where the pointer is, and goes back to the centre", async () => {
  const setup = {
    body: "<section data-pointer></section>",
    css: "section { height: 600px; }",
    script: 'import "/pointer.ts"; globalThis.ready = true;',
  };
  const page = await open(setup);
  await page.waitForFunction(() => globalThis.ready);
  await page.mouse.move(800, 0);
  await page.mouse.move(600, 150);
  await styleIs(page, "section", "--x", 0.5);
  await styleIs(page, "section", "--y", -0.5);
  await page.locator("section").dispatchEvent("pointerleave");
  await styleIs(page, "section", "--x", 0);
  await styleIs(page, "section", "--y", 0);
  await page.close();
  const still = await open({ ...setup, reducedMotion: "reduce" });
  await still.waitForFunction(() => globalThis.ready);
  await still.mouse.move(700, 10);
  assert.equal(await still.locator("section").getAttribute("style"), null);
  await still.close();
});

test("a sequence follows the scroll, and rests for people who asked for less motion", async () => {
  const urls = ["/red.png", "/missing.gif", "/lime.png", "/blue.png"];
  const setup = {
    body: `<section data-frames='${JSON.stringify(urls)}'><div class="pinned"><canvas></canvas></div></section>`,
    css: "section { height: 3000px; } .pinned { position: sticky; top: 0; }",
    script: 'import "/frames.ts"; globalThis.ready = true;',
  };
  const page = await open(setup);
  const shows = (frame) =>
    page.waitForFunction((wanted) => document.querySelector("section").dataset.frame === wanted, frame);
  await shows("0");
  await page.evaluate(() => scrollTo(0, 1600));
  await shows("2");
  await page.evaluate(() => scrollTo(0, 3000));
  await shows("3");
  const colour = await page
    .locator("canvas")
    .evaluate((canvas) => [...canvas.getContext("2d").getImageData(2, 2, 1, 1).data]);
  assert.deepEqual(colour, [0, 0, 255, 255]);
  await page.evaluate(() => scrollTo(0, 800));
  await shows("0");
  await page.close();
  const still = await open({ ...setup, reducedMotion: "reduce" });
  await still.waitForFunction(() => globalThis.ready);
  assert.equal(await still.locator("section").getAttribute("data-frame"), null);
  await still.close();
});

test("a slider plays a sequence, also for people who asked for less motion", async () => {
  const urls = ["/red.png", "/lime.png", "/blue.png"];
  const page = await open({
    body: `<section data-frames='${JSON.stringify(urls)}'><canvas></canvas>
      <input type="range" min="0" max="10" value="0" aria-label="Open"></section>`,
    script: 'import "/frames.ts";',
    reducedMotion: "reduce",
  });
  const shows = (frame) =>
    page.waitForFunction((wanted) => document.querySelector("section").dataset.frame === wanted, frame);
  await shows("0");
  await page.locator("input").press("End");
  await shows("2");
  await page.close();
});

test("a sequence that blends mixes the two nearest pictures, and one that does not shows one", async () => {
  const colourAt = async (blend) => {
    const page = await open({
      body: `<section ${blend} data-frames='${JSON.stringify(["/red.png", "/blue.png"])}'><canvas></canvas>
        <input type="range" min="0" max="10" value="4" aria-label="Hour"></section>`,
      script: 'import "/frames.ts";',
      reducedMotion: "reduce",
    });
    await page.waitForLoadState("networkidle");
    await page.waitForFunction(() => document.querySelector("section").dataset.frame === "0");
    const pixel = await page.evaluate(() => [
      ...document.querySelector("canvas").getContext("2d").getImageData(0, 0, 1, 1).data,
    ]);
    await page.close();
    return pixel;
  };
  const [red, , blue] = await colourAt("data-blend");
  assert.ok(red > 130 && red < 175 && blue > 80 && blue < 125, `red ${red}, blue ${blue}`);
  const [alone, , none] = await colourAt("");
  assert.ok(alone > 250 && none < 5, `red ${alone}, blue ${none}`);
});

const STAGE = {
  body: '<div class="gap"></div><div class="stage"><canvas></canvas></div><div class="gap"></div>',
  css: ".gap { height: 3000px; } .stage { height: 400px; }",
  script: `import { openStage } from "/stage.ts";
    openStage(document.querySelector(".stage"), () => import("/scene.js")); globalThis.ready = true;`,
};
const liveOf = (page) => page.locator(".stage").getAttribute("data-live");

test("a real-time scene starts when it is near, and rests out of sight", async () => {
  const page = await open(STAGE);
  await page.waitForFunction(() => globalThis.ready);
  assert.equal(await page.evaluate(() => globalThis.drawn), undefined);
  await page.evaluate(() => scrollTo(0, 2900));
  await page.waitForFunction(() => globalThis.drawn > 2);
  assert.equal(await liveOf(page), "");
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(200);
  const drawn = await page.evaluate(() => globalThis.drawn);
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => globalThis.drawn), drawn);
  await page.close();
});

test("a scene that does not arrive, or breaks, leaves the picture and says why", async () => {
  const breaks = SCENE.replace(
    "context.fillRect",
    'if (globalThis.drawn > 3) throw new Error("Broken"); context.fillRect',
  );
  for (const scene of [null, breaks]) {
    const page = await open({ ...STAGE, scene });
    const reported = page.waitForEvent("pageerror");
    await page.waitForFunction(() => globalThis.ready);
    await page.evaluate(() => scrollTo(0, 2900));
    assert.match((await reported).message, scene ? /Broken/ : /import/);
    assert.equal(await liveOf(page), null);
    await page.close();
  }
});

test("a scene waits for its model, and its clock stops for people who asked for less motion", async () => {
  const slow = SCENE.replace(
    "(canvas) => {",
    "async (canvas) => { await new Promise((done) => setTimeout(done, 100));",
  ).replace("context.fillRect", "globalThis.seconds = seconds; context.fillRect");
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const page = await open({ ...STAGE, scene: slow, reducedMotion });
    await page.evaluate(() => scrollTo(0, 2900));
    await page.waitForFunction(() => globalThis.drawn > 5);
    assert.equal(await liveOf(page), "");
    const hasMoved = await page.evaluate(() => globalThis.seconds > 0);
    assert.equal(hasMoved, reducedMotion === "no-preference");
    await page.close();
  }
});
