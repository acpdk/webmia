import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { browserProblems } from "../../src/verify/browser.js";

let base;
before(async () => {
  base = await mkdtemp(join(tmpdir(), "webmia-layout-"));
});
after(() => rm(base, { recursive: true }));

let pages = 0;

/** Opens one page with these styles and returns what the layout checks say about it. */
async function layoutOf({ body, css = "", direction = "ltr" }) {
  pages += 1;
  const dist = join(base, String(pages));
  await mkdir(dist);
  const html = `<!doctype html><html lang="en" dir="${direction}"><head><title>Test</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="/page.css"></head><body><main><h1>Title</h1>${body}</main></body></html>`;
  await writeFile(join(dist, "index.html"), html);
  await writeFile(join(dist, "page.css"), `body { margin: 0; background: #fff; color: #111; } ${css}`);
  const { problems } = await browserProblems({
    origin: "https://example.com",
    dist,
    files: [{ path: "index.html" }, { path: "page.css" }],
    addresses: ["/"],
    screenshots: join(base, `screenshots-${pages}`),
  });
  return problems
    .filter(({ rule }) => ["overflow", "covered-text", "reversed-number"].includes(rule))
    .map(({ rule, detail }) => `${rule}: ${detail}`);
}

const DRAWING =
  '<svg viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h10v10H0z" fill="#c33"/></svg>';
const OVER = "position: absolute; top: 0; left: 0; width: 200px; height: 60px; pointer-events: none;";
const everyWidth = (text) => [360, 320, 1440, 960].map((width) => `covered-text: ${text(width)}`);

test("finds text under a drawing, an image or a decoration, at every width", async () => {
  const expected = everyWidth((width) => `1 word(s) cannot be read at ${width} px: Hidden`).sort();
  const drawing = await layoutOf({
    body: `<div class="box"><p>Hidden</p>${DRAWING}</div>`,
    css: `.box { position: relative; } svg { ${OVER} }`,
  });
  assert.deepEqual(drawing.sort(), expected);
  const decoration = await layoutOf({
    body: '<div class="box"><p>Hidden</p></div>',
    css: `.box { position: relative; } .box::after { content: ""; ${OVER} background: linear-gradient(#c33, #a22); }`,
  });
  assert.deepEqual(decoration.sort(), expected);
});

test("finds text that is covered only between a phone and a desktop", async () => {
  const problems = await layoutOf({
    body: `<div class="box"><p>Hidden</p>${DRAWING}</div>`,
    css: `.box { position: relative; } svg { display: none; ${OVER} }
      @media (width: 960px) { svg { display: block; } }`,
  });
  assert.deepEqual(problems, ["covered-text: 1 word(s) cannot be read at 960 px: Hidden"]);
});

test("finds covered text far down a long page", async () => {
  const problems = await layoutOf({
    body: `<div class="tall"></div><div class="box"><p>Hidden</p>${DRAWING}</div>`,
    css: `.tall { height: 9000px; } .box { position: relative; } svg { ${OVER} }`,
  });
  assert.equal(problems.length, 4);
});

test("accepts text over a drawing, hidden on purpose, clipped, or in a scrolling box", async () => {
  const problems = await layoutOf({
    body: `<div class="box">${DRAWING}<p>Over</p></div>
      <a class="skip" href="#x">Skip</a><p class="gone">Gone</p><p class="faint">Faint</p>
      <p class="gradient">Gradient</p><details><summary>More</summary>Folded</details>
      <div class="scroller" tabindex="0"><p>Along ${"wide ".repeat(100)}</p></div><p>After ❤ — end.</p>
      <svg id="x" width="80" height="30"><text x="0" y="20">Drawn</text></svg>`,
    css: `.box { position: relative; } .box svg { ${OVER} } .box p { position: relative; color: #fff; }
      .skip { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .gone { visibility: hidden; } .faint { opacity: 0; }
      .gradient { background: linear-gradient(#111, #333); background-clip: text; -webkit-text-fill-color: transparent; }
      .scroller { overflow: auto; } .scroller p { width: 3000px; }`,
  });
  assert.deepEqual(problems, []);
});

test("finds a phone number that reads backwards on a page from right to left", async () => {
  const phone = (body) => layoutOf({ body: `<p>${body}</p>`, direction: "rtl" });
  const wrong = await phone('<a href="tel:+966500000000">+966 50 000 0000</a>');
  assert.deepEqual(wrong, ["reversed-number: shows +966 50 000 0000 backwards"]);
  assert.deepEqual(await phone('<a href="tel:+966500000000"><bdi dir="ltr">+966 50 000 0000</bdi></a>'), []);
});

test("finds a page that downloads too much, late pictures included", async () => {
  const dist = join(base, "heavy");
  await mkdir(dist);
  const html = '<!doctype html><title>x</title><p>Text</p><img src="/a.png" alt=""><img src="/b.png" alt="">';
  await writeFile(join(dist, "index.html"), html);
  const files = [{ path: "index.html" }, { path: "a.png" }, { path: "b.png" }];
  const visit = async (size) => {
    await writeFile(join(dist, "a.png"), Buffer.alloc(size));
    await writeFile(join(dist, "b.png"), Buffer.alloc(size));
    const screenshots = join(base, "heavy-screenshots");
    const source = { origin: "https://example.com", dist, files, addresses: ["/"], screenshots };
    return (await browserProblems(source)).problems.filter(({ rule }) => rule === "page-weight");
  };
  assert.equal((await visit(1_100_000)).length, 2);
  assert.equal((await visit(900_000)).length, 0);
});
