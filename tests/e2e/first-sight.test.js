import assert from "node:assert/strict";
import { test } from "node:test";
import { pageChecker } from "../support/page.js";

const { layoutOf } = await pageChecker(["first-sight", "scripted-text"]);

const about = {
  business: { trade: "Baker", serves: ["Testville"] },
  action: "mailto:hello@example.com",
  language: "en",
};
const FAR = '<div class="far"></div>';
const css = ".far { height: 2000px; } .hidden { opacity: 0; }";
const WAY = '<a href="/">Order</a>';

test("finds a first screen that does not say what it is, where or what to do", async () => {
  const below = `${FAR}<p>A bakery in Testville</p>${WAY}`;
  assert.deepEqual(await layoutOf({ body: below, css, about }), [
    'first-sight: the first screen at 360 px does not show what it is ("Baker"), nor where it is ("Testville"), nor anything to do',
  ]);
  const hidden = `<p class="hidden">A bakery in Testville</p>${WAY}${below}`;
  assert.match(
    (await layoutOf({ body: hidden, css, about }))[0],
    /what it is .* nor where it is \("Testville"\)$/,
  );
});

test("accepts a first screen that says it in words or in the name of a picture", async () => {
  const picture = '<svg role="img" aria-label="Testville from above" width="50" height="50"></svg>';
  const header = '<header><a href="mailto:hello@example.com?subject=x">Order</a></header>';
  assert.deepEqual(await layoutOf({ header, body: `<p>Bakeries</p>${picture}${FAR}`, css, about }), []);
  const tool = `<p>Bakery, Testville</p><label>Bread <select><option>One</option></select></label>${FAR}`;
  assert.deepEqual(await layoutOf({ body: tool, css, about }), []);
});

test("finds what only a script writes, and accepts what a script shows or a few words", async () => {
  const WORDS = "alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike";
  const fill = (words) => ({ "fill.js": `document.querySelector("#x").textContent = "${words}";` });
  const page = (inside, files) =>
    layoutOf({
      body: `<p>Bakery, Testville ${WAY}</p><p id="x">${inside}</p><script type="module" src="/fill.js"></script>`,
      files,
      about,
    });
  const [problem] = await page("", fill(WORDS));
  assert.match(
    problem,
    /^scripted-text: 13 different words exist only once a script has run, such as: alpha, /,
  );
  assert.deepEqual(await page("", fill("alpha bravo charlie")), []);
  assert.deepEqual(await page(WORDS, fill(WORDS.toUpperCase())), []);
});
