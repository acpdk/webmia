import assert from "node:assert/strict";
import { test } from "node:test";
import { readDocument, says } from "../src/verify/document.js";
import { findableProblems } from "../src/verify/findable.js";
import { exampleSite } from "./support/site.js";

const DATA = { "@context": null, "@graph": [{ "@type": ["Bakery"] }] };
const script = (data) => `<script type="application/ld+json">${data}</script>`;

/** The problems of a site whose home page is right except for `parts`. */
async function found({ change = () => undefined, details = "", ...parts } = {}) {
  const site = await exampleSite((data) => {
    data.business = {
      trade: "Baker",
      type: "Bakery",
      address: { street: "1 Test Street", locality: "Testville", postal_code: "00100", country: "MX" },
      hours: [{ days: ["Monday"], opens: "08:00", closes: "17:30" }],
      profiles: ["https://social.example.com/test"],
    };
    data.decisions = undefined;
    change(data);
  });
  const mark = '<header><a href="/">Test <b>Site</b></a></header>';
  const {
    title = "Bakery in Testville",
    header = mark,
    data = script(JSON.stringify(DATA)),
    text = '1 Test Street, 00100 Testville. 8 am to 5:30 pm. <a href="https://social.example.com/test">Us</a>',
    links = '<a href="mailto:hello@example.com?subject=Bread">Order</a>',
  } = parts;
  const page = (inside, name = title) =>
    readDocument(`<title>${name}</title>${header}<main>${inside}</main>`);
  const pages = new Map([
    ["/", page(`<h1>x</h1>${data}${text}${links}`)],
    ["/details/", page(details || '<a href="/">Home</a>')],
    ["/privacy/", page("Privacy")],
    ["/404.html", page("Not found")],
  ]);
  return findableProblems({ site, pages })
    .filter(({ rule }) => rule !== "decisions" || site.decisions)
    .map(({ rule, level, page: address, detail }) => `${level} ${rule} ${address}: ${detail}`);
}

test("a site that says what it is, where and what to do has no problems", async () => {
  assert.deepEqual(await found(), []);
});

test("finds data for search engines that is broken, missing or praises itself", async () => {
  assert.match((await found({ data: script("{") }))[0], /^error structured-data \/: .* is not JSON/);
  assert.deepEqual(await found({ data: "" }), [
    "error structured-data /: does not tell search engines that this is a Bakery",
  ]);
  const praised = { ...DATA, "@graph": [{ "@type": "Bakery", aggregateRating: { ratingValue: 5 } }] };
  assert.deepEqual(await found({ data: script(JSON.stringify(praised)) }), [
    "error structured-data /: gives search engines a aggregateRating of the business itself",
    "error structured-data /: gives search engines a ratingValue of the business itself",
  ]);
  const none = (data) => delete data.business;
  assert.match((await found({ change: none }))[0], /^warning business-data \/: /);
  assert.equal((await found({ change: none })).length, 1);
});

test("finds what search engines are told and no page shows", async () => {
  assert.deepEqual(await found({ text: "Testville, 8:00 to 17.30" }), [
    "warning unseen-data /: site.yaml has in business what no page shows: 1 Test Street, 00100, https://social.example.com/test",
  ]);
  const rest = '1 TEST STREET 00100 Testville <a href="https://social.example.com/test">Us</a>';
  for (const hours of ["08:00 17:30", "8 to 5.30", "8h 17h30", "8 Uhr, 17:30"]) {
    assert.deepEqual(await found({ text: `${rest} ${hours}` }), [], hours);
  }
  for (const hours of ["18:00 17:30", "8:05 17:30", "80 17:30"]) {
    assert.deepEqual(
      await found({ text: `${rest} ${hours}` }),
      ["warning unseen-data /: site.yaml has in business what no page shows: 08:00"],
      hours,
    );
  }
});

test("finds a title that says neither what it is nor where", async () => {
  assert.deepEqual(await found({ title: "Welcome" }), [
    'warning result-words /: its title does not say what it is: "Baker"',
    'warning result-words /: neither its title nor its description says where: "Testville"',
  ]);
});

test("the description may say where", async () => {
  const header =
    '<meta name="description" content="Bread in Testville"><header><a href="/">Test Site</a></header>';
  assert.deepEqual(await found({ title: "Bakery", header }), []);
});

test("finds a page that leads nowhere, and accepts the one where the action happens", async () => {
  const deadEnd =
    "warning no-way-on /details/: its content links neither to the main action nor to another page";
  for (const details of ['<a href="/privacy/">Privacy</a>', '<a href="/details/#top">Up</a>', "Words"]) {
    assert.deepEqual(await found({ details }), [deadEnd], details);
  }
  const change = (data) => {
    data.strategy.primary_action.href = "/details/#form";
  };
  assert.deepEqual(await found({ change, details: "Words", links: '<a href="/details/">Order</a>' }), []);
});

test("finds the pages without the name of the site", async () => {
  const problems = await found({ header: '<a href="/">Home</a><a href="/details/">Test Site</a>' });
  assert.equal(problems.filter((problem) => problem.includes("brand-mark")).length, 4);
  assert.deepEqual(await found({ header: '<a href="/" aria-label="Test Site, home"></a>' }), []);
});

test("a decision needs its words on the page it names", async () => {
  const change = (words) => (data) => {
    const shown = { decision: "x", page: "/", words: "test street" };
    const [psychology, answers, brand] = [shown, shown, shown];
    const seen = { decision: "x", page: "/" };
    data.decisions = { psychology, search: { ...shown, words }, answers, brand, colour: seen, layout: seen };
  };
  assert.deepEqual(await found({ change: change("Bakery in  TESTVILLE") }), []);
  assert.deepEqual(await found({ change: change("The best") }), [
    'error decisions /: does not show the words that prove its search decision: "The best"',
  ]);
});

test("asks for the decisions of a site that has none", async () => {
  const site = await exampleSite((data) => delete data.decisions);
  const [problem] = findableProblems({ site, pages: new Map() }).filter(({ rule }) => rule === "decisions");
  assert.match(problem.detail, /psychology, search, answers, brand, colour, layout/);
});

test("finds a box that comes ticked in a form, and leaves other controls alone", async () => {
  const box = '<input type="CHECKBOX" name="news" checked>';
  assert.deepEqual(
    await found({ text: undefined, links: `<a href="/details/">x</a><form action="/">${box}</form>` }),
    ["error ticked-box /: a form comes with a box already ticked: news"],
  );
  const others = '<form action="/"><input type="checkbox"><input type="radio" checked><input checked></form>';
  const way = '<a href="/details/">x</a>';
  assert.deepEqual(await found({ links: `${way}${box}<form>${box}</form>${others}` }), []);
  assert.deepEqual(await found({ links: `${way}<fieldset action="/">${box}</fieldset>` }), []);
});

test("a text says a phrase with other endings, accents and order, in any script", () => {
  assert.ok(says("Las PANADERIAS de Zamora", "panadería"));
  assert.ok(says("GROSSE AUSWAHL", "große Auswahl"));
  assert.ok(says("Jamon", "jamón") && says("A shop of wine", "Wine shop"));
  assert.ok(says("Family matters: lawyers", "Lawyer for families"));
  assert.ok(!says("Family matters", "Family lawyer"));
  assert.ok(says("東京のパン屋です", "パン屋"));
  assert.ok(says("Our spa", "Spa") && !says("Our shop", "Spa"));
});
