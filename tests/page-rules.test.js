import assert from "node:assert/strict";
import { test } from "node:test";
import { accessibleName, readDocument } from "../src/verify/document.js";
import { pageProblems, resourceUrls } from "../src/verify/rules.js";

const ORIGIN = "https://www.example.com";
const HEAD =
  '<title>Page</title><meta name="description" content="What it says"><meta name="viewport" content="width=device-width">';

const page = ({ head = HEAD, body = "", html = '<html lang="en">' }) =>
  readDocument(`<!doctype html>${html}<head>${head}</head><body><h1>Page</h1>${body}</body></html>`);

const rulesOf = (parts) => pageProblems(page(parts), { origin: ORIGIN }).map(({ rule }) => rule);

test("a complete page has no problems", () => {
  assert.deepEqual(rulesOf({}), []);
});

const heads = {
  "html-lang": [{ html: "<html>" }],
  title: [
    { head: HEAD.replace("<title>Page</title>", "") },
    { head: HEAD.replace("Page", " ") },
    { head: `${HEAD}<title>Another</title>` },
    { head: HEAD.replace("<title>Page</title>", ""), body: "<svg><title>Page</title></svg>" },
  ],
  description: [
    { head: HEAD.replace("What it says", " ") },
    { head: HEAD.replace('name="description"', "") },
  ],
  viewport: [{ head: HEAD.replace('name="viewport"', "") }],
};
for (const [rule, pages] of Object.entries(heads)) {
  test(`finds a page without its ${rule}`, () => {
    for (const parts of pages) assert.deepEqual(rulesOf(parts), [rule]);
  });
}

const BODIES = [
  ["the title of a drawing is not another title", "<svg><title>A drawing</title></svg>", []],
  ["a level can go down by one or up by any", "<h2>a</h2><h3>b</h3><h4>c</h4><h2>d</h2>", []],
  ["a level cannot be skipped", "<h2>a</h2><h4>b</h4>", ["heading-order"]],
  ["a picture needs both sizes", '<img src="/a.png" alt="" width="1">', ["img-size"]],
  ["a label around the field counts", "<label>Name <input></label>", []],
  ["a label with the id of the field counts", '<label for="a">Name</label><input id="a">', []],
  ["the label of another field does not", '<label for="b">Name</label><input id="a">', ["label"]],
  ["a label for nothing does not", "<label>Name</label><input>", ["label"]],
  ["an empty label does not", '<label for="a"></label><textarea id="a"></textarea>', ["label"]],
  ["fields that show their own text need no label", '<input type="submit"><input type="hidden">', []],
  ["a link needs a name", '<a href="/"></a>', ["empty-control"]],
  ["an anchor without address is no control", '<a id="x"></a>', []],
  ["the name may be in another element", '<p id="n">Menu</p><button aria-labelledby=" n "></button>', []],
  ["but not in one that is not there", '<button aria-labelledby="n"></button>', ["empty-control"]],
  ["the name may be the title of its drawing", "<button><svg><title>Menu</title></svg></button>", []],
  ["but not the title of another drawing", "<button></button><svg><title>x</title></svg>", ["empty-control"]],
  ["a style in the page is refused", "<style>a{}</style>", ["inline-code"]],
  ["a meta that repeats a header is not a refresh", '<meta http-equiv="content-language" content="en">', []],
  ["pictures written as data are the page's own", '<img src="data:," alt="" width="1" height="1">', []],
  ["a drawing from another server", '<svg><use href="https://example.org/a.svg"/></svg>', ["third-party"]],
  ["a picture of a drawing too", '<svg><image xlink:href="//example.org/a"/></svg>', ["third-party"]],
  ["a link to another site loads nothing", '<a href="https://example.org/">x</a>', []],
];
for (const [name, body, rules] of BODIES) {
  test(`page rules: ${name}`, () => assert.deepEqual(rulesOf({ body }), rules));
}

test("only the links of the head that load something are resources", () => {
  const links =
    '<link rel="canonical" href="/a"><link rel="alternate ICON" href="/b"><link rel="me" href="/c">';
  assert.deepEqual(resourceUrls(page({ head: HEAD + links })), ["/b"]);
  assert.equal(page({ head: HEAD + links }).link("me"), "/c");
});

test("every text still to be written is counted", () => {
  const [problem] = pageProblems(page({ body: "<p>[[PENDING: a]]</p><p>Lorem ipsum</p>" }), {
    origin: ORIGIN,
    preview: true,
  });
  assert.equal(problem.level, "warning");
  assert.match(problem.detail, /^2 /);
});

test("the name of a control joins every place it can come from", () => {
  const document = page({
    body: '<b id="x">One</b><button aria-label="Two" aria-labelledby="x">Three <img alt="Four"></button><img alt="Five">',
  });
  assert.equal(accessibleName(document.byName("button")[0], document), "Two One Three Four");
});
