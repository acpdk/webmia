import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { browserProblems } from "../../src/verify/browser.js";

let base;
before(async () => {
  base = await mkdtemp(join(tmpdir(), "webmia-layout-"));
});
after(() => rm(base, { recursive: true }));

const LAYOUT = ["overflow", "covered-text", "reversed-number", "inner-scroll", "covered-control"];
let pages = 0;

/** Opens one page with these styles and returns what the layout checks say about it. */
async function layoutOf({ body, css = "", direction = "ltr", rules = LAYOUT }) {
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
  return problems.filter(({ rule }) => rules.includes(rule)).map(({ rule, detail }) => `${rule}: ${detail}`);
}

const DRAWING =
  '<svg viewBox="0 0 10 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h10v10H0z" fill="#c33"/></svg>';
const OVER = "position: absolute; top: 0; left: 0; width: 200px; height: 60px; pointer-events: none;";
const everyWidth = (text) =>
  [360, 320, 1440, 720, 960, 1920, 2560].map((width) => `covered-text: ${text(width)}`);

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

test("finds covered text in plain black", async () => {
  const problems = await layoutOf({
    body: `<div class="box"><p>Hidden</p>${DRAWING}</div>`,
    css: `body { color: #000; } .box { position: relative; } svg { ${OVER} }`,
  });
  assert.equal(problems.length, 7);
});

test("finds covered text far down a long page", async () => {
  const problems = await layoutOf({
    body: `<div class="tall"></div><div class="box"><p>Hidden</p>${DRAWING}</div>`,
    css: `.tall { height: 9000px; } .box { position: relative; } svg { ${OVER} }`,
  });
  assert.equal(problems.length, 7);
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

test("a bar fixed to the screen does not cover what scrolls behind it, but a drawing still does", async () => {
  const problems = await layoutOf({
    body: `<div class="bar">Call</div>${"<p>Line</p>".repeat(60)}<div class="box"><p>Hidden</p>${DRAWING}</div>
      ${"<p>Line</p>".repeat(20)}`,
    css: `body { padding-bottom: 80px; } .bar { position: fixed; inset: auto 0 0; height: 70px; background: #fd0; }
      .box { position: relative; height: 80px; } svg { ${OVER} }`,
  });
  assert.deepEqual(
    problems.sort(),
    everyWidth((width) => `1 word(s) cannot be read at ${width} px: Hidden`).sort(),
  );
});

test("accepts outlined, transparent, cut short, late and decorative letters", async () => {
  const problems = await layoutOf({
    body: `<p class="outline">Outline</p><p class="clear">Clear</p>
      <p class="cut">${"Shortened ".repeat(200)}</p><p class="clamp">${"Clamped ".repeat(200)}</p>
      <div class="tall"></div><section class="late"><p>Late</p></section>
      <div class="box"><p aria-hidden="true">Letters</p>${DRAWING}</div>`,
    css: `.outline { font-size: 80px; -webkit-text-stroke: 2px #111; }
      .outline { -webkit-text-fill-color: #fff; } .clear { color: oklch(0.2 0.1 200 / 0); }
      .cut { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      .clamp { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
      .tall { height: 5000px; } .late { content-visibility: auto; contain-intrinsic-size: auto 600px; }
      .box { position: relative; } svg { ${OVER} }`,
  });
  assert.deepEqual(problems, []);
});

test("finds a button under a transparent layer, and accepts those that answer", async () => {
  const problems = await layoutOf({
    body: `<div class="bar"></div><p><button>Under</button></p><p><button><span>Fine</span></button></p>
      <label class="switch"><input type="checkbox"><span class="track"></span></label>
      <a class="skip" href="#x">Skip</a><p id="x">${"Words that fill a line. ".repeat(20)}<a href="#x">A long
      link that takes more than one line of this paragraph</a></p>`,
    css: `h1 { height: 0; margin: 0; font-size: 0; } .bar { position: absolute; inset: 0 0 auto; height: 60px; }
      .switch { position: relative; display: block; width: 50px; height: 24px; }
      .track { position: absolute; inset: 0; background: #ccc; }
      .skip { position: absolute; clip-path: inset(50%); }`,
  });
  assert.equal(problems.length, 7, problems.join());
  assert.ok(
    problems.every((problem) => problem.startsWith('covered-control: "Under"')),
    problems.join(),
  );
});

test("finds a button that is off the page, and accepts a link that comes in with the focus", async () => {
  const problems = await layoutOf({
    body: '<a class="skip" href="#x">Skip</a><div id="x" class="photo"><button>Sun</button></div>',
    css: `.skip { position: absolute; left: -999px; } .skip:focus { left: 0; }
      .photo { position: relative; overflow: clip; height: 200px; } .photo button { position: absolute; left: 105%; }`,
  });
  assert.equal(problems.length, 7, problems.join());
  assert.ok(
    problems.every((problem) => problem.startsWith('covered-control: "Sun"')),
    problems.join(),
  );
});

test("names what makes the page wider than the screen", async () => {
  const css = ".cut { overflow: clip; } .cut p { width: 9000px; } .wide { width: 2000px; }";
  const body = '<div class="cut"><p>Cut</p></div><section><p class="wide big">Wide</p></section>';
  for (const direction of ["ltr", "rtl"]) {
    const [first] = await layoutOf({ body, css, direction });
    assert.equal(first, "overflow: is 1640 px wider than the screen at 360 px, because of <p.wide.big>");
  }
});

test("warns when a box scrolls instead of the page", async () => {
  const problems = await layoutOf({
    body: '<div class="app" tabindex="0"><p class="tall">Text</p></div>',
    css: ".app { height: 100vh; overflow: auto; } .tall { height: 3000px; }",
  });
  assert.equal(problems.length, 7);
  assert.match(problems[0], /^inner-scroll/);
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

test("a page without end is captured only up to its limit", async () => {
  const captures = async (screens) => {
    await layoutOf({ body: "<p>Text</p>", css: `main { height: ${screens * 100 - 50}vh; }` });
    const names = await readdir(join(base, `screenshots-${pages}`), { recursive: true });
    return names.filter((name) => /mobile-\d{2}\.png$/.test(name)).length;
  };
  assert.equal(await captures(3), 3);
  assert.equal(await captures(200), 20);
});

test("finds what happens only with motion, on any screen and at the end of a long page", async () => {
  const dist = join(base, "moving");
  await mkdir(dist);
  const html = '<!doctype html><title>x</title><div></div><p>End</p><script src="/a.js"></script>';
  await writeFile(join(dist, "index.html"), html);
  await writeFile(join(dist, "model.bin"), Buffer.alloc(2_200_000));
  const files = ["index.html", "a.js", "model.bin"].map((path) => ({ path }));
  const rulesWhen = async (condition, action) => {
    const script = `document.querySelector("div").style.height = "20000px";
      new IntersectionObserver(([entry]) => {
        const moves = !matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (entry.isIntersecting && moves && ${condition}) setTimeout(() => ${action}, 60);
      }).observe(document.querySelector("p"));`;
    await writeFile(join(dist, "a.js"), script);
    const screenshots = join(base, "moving-screenshots");
    const source = { origin: "https://example.com", dist, files, addresses: ["/"], screenshots };
    return (await browserProblems(source)).problems.map(({ rule }) => rule);
  };
  const foreign = 'fetch("https://cdn.example/model.glb").catch(() => 0)';
  assert.ok((await rulesWhen("innerWidth < 800", foreign)).includes("console"));
  assert.ok((await rulesWhen("innerWidth > 800", foreign)).includes("console"));
  assert.ok((await rulesWhen("true", 'fetch("/model.bin")')).includes("page-weight"));
});

test("loads the late pictures in the middle of a long page", async () => {
  const dist = join(base, "late");
  await mkdir(dist);
  const gap = '<div style="height: 9000px"></div>';
  const html = `<!doctype html><title>x</title>${gap}<img loading="lazy" src="/a.png" alt="">${gap}`;
  await writeFile(join(dist, "index.html"), html);
  await writeFile(join(dist, "a.png"), Buffer.alloc(2_200_000));
  const files = [{ path: "index.html" }, { path: "a.png" }];
  const screenshots = join(base, "late-screenshots");
  const source = { origin: "https://example.com", dist, files, addresses: ["/"], screenshots };
  const { problems } = await browserProblems(source);
  assert.equal(problems.filter(({ rule }) => rule === "page-weight").length, 2);
});

test("measures drawings by their box, and ignores textures and hidden pictures", async () => {
  const firstScreen = async (name, body, css = "") => {
    const dist = join(base, name);
    await mkdir(dist);
    const html = `<!doctype html><title>x</title><link rel="stylesheet" href="/page.css">${body}`;
    await writeFile(join(dist, "index.html"), html);
    await writeFile(
      join(dist, "page.css"),
      `.fill { position: absolute; inset: 0; width: 100%; height: 100%; } ${css}`,
    );
    const files = [{ path: "index.html" }, { path: "page.css" }];
    const screenshots = join(base, `${name}-screenshots`);
    const source = { origin: "https://example.com", dist, files, addresses: ["/"], screenshots };
    const { problems } = await browserProblems({ ...source, pictureLevel: "error" });
    return problems.filter(({ rule }) => rule === "first-screen").length;
  };
  const line = '<svg class="fill" viewBox="0 0 10 10"><path d="M0 0L10 10" stroke="#111"/></svg>';
  const box = '<div class="fill"></div>';
  const image = '<img class="fill" alt="" src="/x.png">';
  assert.equal(await firstScreen("drawing", line), 0);
  assert.equal(await firstScreen("texture", box, ".fill { background: url(/x.png); }"), 2);
  assert.equal(await firstScreen("cover", box, ".fill { background: url(/x.png) no-repeat; }"), 0);
  assert.equal(await firstScreen("faint", image, ".fill { opacity: 0; }"), 2);
  assert.equal(await firstScreen("under", image + box, "div { background: #fff; }"), 2);
  assert.equal(await firstScreen("under-black", image + box, "div { background: #000; }"), 2);
});

const STRIPES = "background: repeating-linear-gradient(90deg, #111 0 6px, #eee 6px 12px)";

test("finds words that a picture behind makes hard to read, and accepts a quiet part", async () => {
  const rules = ["weak-contrast", "busy-background"];
  const over = (css) =>
    layoutOf({ body: '<p class="over">Hidden words</p>', css: `.over { ${css} }`, rules });
  const busy = await over(`font-size: 3rem; ${STRIPES}`);
  assert.ok(busy.length > 0 && busy.every((problem) => /Hidden/.test(problem)), busy.join());
  const dark = await over("background: linear-gradient(#000, #555)");
  assert.ok(dark.every((problem) => problem.startsWith("weak-contrast")) && dark.length === 7, dark.join());
  assert.deepEqual(await over("background: linear-gradient(#ccc, #fff)"), []);
});

test("finds a header that loses its links on a phone, unless a button opens them", async () => {
  const rules = ["lost-menu"];
  const css = "@media (width < 600px) { nav { display: none; } }";
  const links = '<nav><a href="/">Prices</a></nav>';
  const lost = await layoutOf({ body: `<header>${links}</header>`, css, rules });
  assert.match(lost.join(), /^lost-menu: at 360 px.*Prices/);
  const button = '<button aria-expanded="false">Menu</button>';
  assert.deepEqual(await layoutOf({ body: `<header>${button}${links}</header>`, css, rules }), []);
});

test("finds text behind the letters of a bar that stays, and a figure apart from its unit", async () => {
  const rules = ["mixed-letters", "split-figure", "tight-letters"];
  const text = "Words that pass behind the bar. ".repeat(300);
  const bar = (background) =>
    layoutOf({
      body: `<div class="bar">Name of the site</div><p>${text}</p>`,
      css: `.bar { position: fixed; top: 0; left: 0; font-size: 2rem; background: ${background}; }`,
      rules,
    });
  assert.match((await bar("none")).join(), /mixed-letters/);
  assert.deepEqual(await bar("#fff"), []);
  const pieces = await layoutOf({
    body: '<p class="narrow">19 €</p><p class="tight">Title</p>',
    css: ".narrow { width: 1ch; } .tight { font-size: 4rem; letter-spacing: -0.07em; }",
    rules,
  });
  assert.deepEqual([...new Set(pieces.map((problem) => problem.split(":")[0]))].sort(), rules.slice(1));
});

test("finds a large word cut in two and a link stuck to a word, and accepts those that fit", async () => {
  const rules = ["split-word", "glued-link"];
  const css = "h1 { font-size: 4rem; overflow-wrap: anywhere; } .narrow { width: 3ch; }";
  const bad = await layoutOf({
    body: '<main><h1 class="narrow">Monumental</h1><p>Read it in<a href="/">the page</a>.</p></main>',
    css,
    rules,
  });
  assert.deepEqual([...new Set(bad.map((problem) => problem.split(":")[0]))].sort(), rules.toSorted());
  const good =
    '<main><h1>Two words</h1><p>Read it in <a href="/">the page</a>, or「<a href="/">字</a>」.</p></main>';
  assert.deepEqual(await layoutOf({ body: good, css, rules }), []);
});

test("a picture that changes with the width has arrived before each capture", async () => {
  /** Any picture that the browser has not decoded yet would leave its place empty. */
  const drawing = (colour) =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><path fill="${colour}" d="M0 0h9v9H0z"/></svg>`)}`;
  const body = `<picture><source media="(width > 1500px)" srcset="${drawing("black")}">
    <img src="${drawing("white")}" alt=""></picture><p class="over">Title</p>`;
  const css = "img { width: 100%; height: 300px; } .over { position: absolute; top: 90px; color: black; }";
  const found = await layoutOf({ body, css, rules: ["weak-contrast", "covered-text"] });
  assert.ok(found.every((problem) => /1920|2560/.test(problem)) && found.length > 0, found.join());
});
