import assert from "node:assert/strict";
import { test } from "node:test";
import { pageChecker } from "../support/page.js";

const { layoutOf } = await pageChecker(["usual-page"]);

const BUTTON = '<a class="button" href="/">Write to us</a>';
const HALVES =
  '<section class="half"><h2>A heading</h2><svg class="picture" viewBox="0 0 9 9"><path d="M0 0h9v9z"/></svg></section>';
const css = `header { position: sticky; top: 0; display: flex; padding: 10px; background: #fff; }
  section { min-height: 500px; } .button { display: inline-block; padding: 14px; background: #125; color: #fff; }
  .half { display: grid; grid-template-columns: 1fr 1fr; } .picture { width: 600px; height: 450px; }
  footer { background: #111; color: #eee; padding: 40px; }`;

test("warns of a page with the habits that every model repeats, and names them", async () => {
  const body = `<p>Words</p>${BUTTON}${HALVES.repeat(5)}
    <section><h2>Questions</h2>${"<details><summary>One</summary><p>Yes</p></details>".repeat(3)}</section>
    <section><input type="range" aria-label="Hour"></section><section>${BUTTON}</section></main><footer>End</footer>`;
  const header = `<header><a href="/">Name</a>${BUTTON}</header>`;
  const [problem, ...rest] = await layoutOf({ header, body, css });
  assert.deepEqual(rest, [], "only the desktop is looked at");
  assert.match(problem, /has 9 of the 9 habits/);
  assert.match(problem, /a slider; questions that unfold/);
});

test("accepts a page made another way, and one with a few of the habits", async () => {
  const list = `<ul>${"<li><a href='/'>A place</a></li>".repeat(30)}</ul>`;
  assert.deepEqual(await layoutOf({ body: list }), []);
  const few = `<p>Words</p>${BUTTON}${list}<section>${BUTTON}</section>`;
  assert.deepEqual(await layoutOf({ header: `<header>${BUTTON}</header>`, body: few, css }), []);
});
