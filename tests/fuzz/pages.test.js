import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import fc from "fast-check";
import { WebmiaError } from "../../src/envelope.js";
import { parseSite } from "../../src/site-file.js";
import { readDocument } from "../../src/verify/document.js";
import { pageProblems, resourceUrls } from "../../src/verify/rules.js";
import { addressOf, siteProblems } from "../../src/verify/site-rules.js";
import { attack, hostileText } from "../support/fuzz.js";
import { FIXTURE } from "../support/site.js";

const SITE = parseSite(readFileSync(FIXTURE, "utf8"));
const TAGS =
  "html head body title meta link script style a img form input button label select h1 h2 h3 p svg use image " +
  "template iframe table tr td main noscript math select textarea";
const NAMES =
  "href src srcset imagesrcset rel name content property id for type style onclick action formaction " +
  "http-equiv aria-label aria-labelledby aria-hidden data-example xlink:href poster width alt lang";
const VALUES = [
  "stylesheet",
  "description",
  "robots",
  "og:image",
  "refresh",
  "javascript:alert(1)",
  "//example.org/a.js",
  "https://www.example.com/",
  "/_astro/a.js",
  "https://[",
  "#%",
  "data:,",
  "1.5",
];

const tag = fc.constantFrom(...TAGS.split(" "));
const attribute = fc.tuple(
  fc.oneof({ weight: 5, arbitrary: fc.constantFrom(...NAMES.split(" ")) }, hostileText),
  fc.oneof(fc.constantFrom(...VALUES), hostileText),
);
const opening = fc
  .tuple(tag, fc.array(attribute, { maxLength: 4 }))
  .map(([name, attrs]) => `<${name} ${attrs.map(([key, value]) => `${key}="${value}"`).join(" ")}>`);
const html = fc
  .array(
    fc.oneof(
      opening,
      tag.map((name) => `</${name}>`),
      hostileText,
    ),
    { maxLength: 25 },
  )
  .map((parts) => parts.join(""));

function assertProblems(problems) {
  for (const { rule, level, detail } of problems) {
    assert.match(rule, /^[a-z0-9-]+$/);
    assert.ok(["error", "warning"].includes(level));
    assert.equal(typeof detail, "string");
  }
}

test("any page can be read and gets its list of problems", () =>
  attack(html, (source) => {
    const document = readDocument(source);
    assertProblems(pageProblems(document, { origin: SITE.site.url, preview: false }));
    assert.ok(resourceUrls(document).every((url) => typeof url === "string"));
  }));

const path = fc.constantFrom("index.html", "404.html", "details/index.html", "privacy/index.html", "x.html");
const asset = fc.tuple(
  fc.constantFrom("_astro/a.js", "_astro/b.js", "a.css", "b.PNG", ".env", "c.php"),
  fc.oneof(
    hostileText,
    fc.constantFrom('import"./b.js"', 'from "/_astro/a.js"', "url(//example.org/x)", "document.cookie"),
  ),
);

test("any set of pages and files gets its list of problems", () =>
  attack(
    fc.record({
      built: fc.dictionary(path, html),
      assets: fc.array(asset, { maxLength: 4 }),
      sitemap: hostileText,
      preview: fc.boolean(),
    }),
    ({ built, assets, sitemap, preview }) => {
      const contents = new Map(
        [...Object.entries(built), ...assets].map(([name, text]) => [name, Buffer.from(text)]),
      );
      const files = [...contents].map(([name, content]) => ({ path: name, size: content.length }));
      const pages = new Map(
        Object.entries(built).map(([name, text]) => [addressOf(name), readDocument(text)]),
      );
      assertProblems(siteProblems({ site: SITE, pages, files, contents, sitemap, preview }));
    },
    { share: 0.5 },
  ));

test("something that loads from another server never passes, however the page writes it", () =>
  attack(fc.tuple(html, hostileText), ([source, query]) => {
    const address = `https://example.org/${encodeURIComponent(query.toWellFormed())}`;
    const document = readDocument(`<!doctype html><body><img src="${address}">${source}`);
    const rules = pageProblems(document, { origin: SITE.site.url }).map(({ rule }) => rule);
    assert.ok(rules.includes("third-party"));
  }));

test("a page nested without end is refused instead of exhausting the memory", () => {
  const nested = (levels) => readDocument("<div>".repeat(levels));
  assert.equal(nested(511).byName("div").length, 511);
  for (const levels of [512, 5_000, 50_000]) {
    assert.throws(() => nested(levels), WebmiaError);
  }
});
