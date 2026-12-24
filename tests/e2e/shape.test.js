import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { pageChecker } from "../support/page.js";

const { layoutOf, lastScreenshots } = await pageChecker([
  "crossed-text",
  "lost-picture",
  "late-heading",
  "broken-label",
  "empty-area",
]);

const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><path fill="#357" d="M0 0h600v400H0z"/></svg>`;
const files = { "a.svg": PICTURE };

test("finds a text over another, and accepts neighbours, tight lines, letters as picture and bars", async () => {
  const rules = ["crossed-text"];
  const crossed = await layoutOf({
    body: '<div class="box"><h2>Large heading</h2><p>Small words beside it</p></div>',
    css: ".box { position: relative; } h2 { font-size: 3rem; margin: 0; } p { position: absolute; top: 12px; margin: 0; }",
    rules,
  });
  assert.equal(crossed.length, 7);
  assert.match(crossed[0], /"Large heading" and "Small words beside it"/);
  const fine = await layoutOf({
    body: `<h2>Two lines of a heading <em>that are close</em> together in here</h2><p>After <b>it</b></p>
      <div class="box"><p class="big" aria-hidden="true">Name</p><p>Words over a name as large as a picture</p></div>
      <div class="cut"><p>Seen</p><p>Cut out</p></div><p>Under what is cut</p>
      <div class="bar">Bar</div>${"<p>Line</p>".repeat(30)}`,
    css: `h2 { font-size: 3rem; line-height: 0.98; margin: 0; } .box { position: relative; }
      .big { position: absolute; top: 0; margin: 0; font-size: 5rem; } .cut { height: 50px; overflow: hidden; }
      .bar { position: sticky; top: 0; background: #fff; }`,
    rules,
  });
  assert.deepEqual(fine, []);
});

test("finds a picture that takes no room, and accepts one that is hidden or drawn", async () => {
  const rules = ["lost-picture"];
  const body = '<div class="box"><img src="/a.svg" alt="A place"></div>';
  const lost = await layoutOf({ body, css: "img { height: 0; }", files, rules });
  assert.equal(lost.length, 7);
  assert.match(lost[0], /takes no room at \d+ px: A place/);
  assert.deepEqual(await layoutOf({ body, files, rules }), []);
  assert.deepEqual(await layoutOf({ body, css: ".box { display: none; }", files, rules }), []);
});

test("finds a main heading under the first screen", async () => {
  const rules = ["late-heading"];
  const css = "main { padding-top: 700px; }";
  const late = await layoutOf({ body: "<p>Text</p>", css, rules });
  assert.deepEqual(late.map((problem) => problem.match(/at (\d+) px/)[1]).toSorted(), ["320", "360", "720"]);
  assert.deepEqual(await layoutOf({ body: "<p>Text</p>", rules }), []);
});

test("finds a name and a button of the header in two lines, on a phone", async () => {
  const rules = ["broken-label"];
  const header = '<header><a href="/">Name of the site</a><button>Press</button></header>';
  const css = "header a { display: inline-block; } @media (width < 500px) { header a { width: 6rem; } }";
  assert.match((await layoutOf({ body: "", header, css, rules })).join(), /at 360 px: Name of the site$/);
  assert.deepEqual(await layoutOf({ body: "", header, rules }), []);
});

test("finds a large hole beside a long column, and accepts one that a picture or a sticky text fills", async () => {
  const rules = ["empty-area"];
  const lines = "<p>Some words in this column, enough of them to go from side to side</p>".repeat(24);
  const columns = (left) => `<section><div>${left}</div><div class="long">${lines}</div></section>`;
  const css = "section { display: grid; grid-template-columns: 1fr 1fr; } img { width: 100%; height: 100%; }";
  const hole = await layoutOf({ body: columns("<h2>Short</h2>"), css, rules });
  assert.match(
    hole.join(),
    /^empty-area: .* at 1440 px: \d+ by \d+ px, \d+ px from the left and \d+ px down, after "Short"$/,
  );
  assert.deepEqual(await layoutOf({ body: columns('<img src="/a.svg" alt="">'), css, files, rules }), []);
  const sticky = `${css} h2 { position: sticky; top: 0; font-size: 6rem; }`;
  assert.deepEqual(await layoutOf({ body: columns("<h2>Short and large</h2>"), css: sticky, rules }), []);
});

test("looks at the page again with its controls at both ends, and captures it", async () => {
  const rules = ["covered-text", "crossed-text"];
  const body = `<label>Hour <input type="range" min="1" max="9" value="5"></label>
    <div class="box"><p class="one">First text</p><p class="two">Second text</p></div>
    <script src="/move.js"></script>`;
  const script = `const range = document.querySelector("input");
    range.addEventListener("input", () => { document.body.dataset.hour = range.value; });`;
  const css = `.box { position: relative; } p { margin: 0; } .two { position: absolute; top: 40px; }
    [data-hour="9"] .two { top: 0; }`;
  const found = await layoutOf({ body, css, files: { "move.js": script }, rules });
  assert.equal(found.length, 2);
  assert.ok(
    found.every((problem) => /First text.*Second text.*\(controls at the last position\)$/.test(problem)),
  );
  const captures = await readdir(join(lastScreenshots(), "screens"));
  assert.equal(captures.filter((name) => /-moved-(first|last)\.png$/.test(name)).length, 4);
  await layoutOf({ body: "<p>Nothing to move</p>", rules });
  const still = await readdir(join(lastScreenshots(), "screens"));
  assert.deepEqual(
    still.filter((name) => name.includes("moved")),
    [],
  );
});
