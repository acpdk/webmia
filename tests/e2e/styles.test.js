import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");
const picture = (width, height) =>
  `<img alt="" width="${width}" height="${height}" src="data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
  )}">`;

let browser;
let styles;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.WEBMIA_CHROMIUM });
  const examples = (await read("skills/art-direction/references/composition.md")).matchAll(
    /```css\n([\s\S]*?)```/g,
  );
  styles = [
    await read("template/src/styles/tokens.css"),
    await read("template/src/styles/base.css"),
    ...[...examples].map(([, css]) => css),
  ].join("\n");
});
after(() => browser.close());

/** Opens the scene with the template's styles and the skill's examples, and measures these parts. */
async function measure({ width, body, parts, tight = true, media }) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  await page.emulateMedia({ media });
  await page.setContent(
    `<!doctype html><html lang="en" ${tight ? "data-tight" : ""}><style>${styles}</style><main>${body}</main>`,
  );
  const boxes = await page.evaluate(
    (selectors) =>
      selectors.map((selector) => {
        const element = document.querySelector(selector);
        const { left, right, top, bottom, width: wide } = element.getBoundingClientRect();
        return { left, right, top, bottom, width: wide, spacing: getComputedStyle(element).letterSpacing };
      }),
    parts,
  );
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await page.close();
  return { boxes, overflow };
}

test("the opening fills the width and leaves the next scene in sight", async () => {
  const body = `<section class="grid opening">${picture(2400, 1600)}<div class="words"><h1>Title</h1></div></section>
    <section class="section next"><h2>Next</h2></section>`;
  for (const width of [360, 1440]) {
    const { boxes, overflow } = await measure({ width, body, parts: [".opening > img", ".next"] });
    const [image, next] = boxes;
    assert.equal(overflow, 0);
    assert.deepEqual([image.left, image.right], [0, width]);
    assert.ok(next.top < 800, `the next scene starts at ${next.top} px at ${width} px`);
    assert.ok(image.bottom <= next.top + 1);
  }
});

test("the other compositions stack on a phone and share the row on a desktop", async () => {
  const scenes = {
    halves: `<figure>${picture(900, 600)}</figure><div class="words"><p>Words</p></div>`,
    steps: `<figure>${picture(900, 600)}</figure><ol><li>One</li><li>Two</li></ol>`,
  };
  for (const [name, content] of Object.entries(scenes)) {
    const scene = { body: `<section class="section ${name}">${content}</section>` };
    const parts = [`.${name} > figure`, `.${name} > figure + *`];
    const phone = await measure({ ...scene, width: 360, parts });
    assert.equal(phone.overflow, 0, name);
    assert.ok(phone.boxes[1].top >= phone.boxes[0].bottom, `${name} stacks`);
    assert.ok(phone.boxes[0].width > 300, `${name} uses the phone's width`);
    const desktop = await measure({ ...scene, width: 1440, parts });
    assert.ok(desktop.boxes[1].left >= desktop.boxes[0].right, `${name} shares the row`);
  }
  const overlap = `<section class="section overlap">${picture(1600, 900).replace("<img", '<img class="wide"')}
    ${picture(800, 600).replace("<img", '<img class="detail"')}</section>`;
  const parts = [".wide", ".detail"];
  const phone = await measure({ width: 360, body: overlap, parts });
  assert.ok(phone.boxes[1].top >= phone.boxes[0].bottom && phone.overflow === 0);
  const desktop = await measure({ width: 1440, body: overlap, parts });
  assert.ok(desktop.boxes[1].left < desktop.boxes[0].right && desktop.boxes[1].top < desktop.boxes[0].bottom);
});

test("headings are tightened only where the script accepts it", async () => {
  const spacing = async (tight) =>
    (await measure({ width: 1440, body: "<h1>Title</h1>", parts: ["h1"], tight })).boxes[0].spacing;
  assert.equal(await spacing(false), "normal");
  assert.notEqual(await spacing(true), "normal");
});

test("paper gets the text without what only a screen can use", async () => {
  const body = `<header class="site-header">Name</header><h1>Title</h1><a class="button" href="/">Go</a>`;
  const { boxes } = await measure({
    width: 794,
    body,
    parts: [".site-header", "h1", ".button"],
    media: "print",
  });
  assert.deepEqual(
    boxes.map(({ width }) => width > 0),
    [false, true, false],
  );
});

test("the header and the footer line up with the first column at every width", async () => {
  const body = `<header class="site-header"><a class="brand" href="/">Name</a></header>
    <section class="section"><h2>Title</h2></section><footer class="site-footer"><p>End</p></footer>`;
  for (const width of [320, 768, 1440, 1920, 2560]) {
    const parts = [".brand", ".section > h2", ".site-footer > p"];
    const { boxes, overflow } = await measure({ width, body, parts });
    const [brand, title, end] = boxes.map(({ left }) => Math.round(left));
    assert.equal(overflow, 0);
    assert.ok(Math.abs(brand - title) <= 1 && Math.abs(end - title) <= 1, `${width}: ${[brand, title, end]}`);
  }
});
