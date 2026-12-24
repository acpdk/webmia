import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { staticProblems } from "../src/verify/index.js";
import { exampleSite } from "./support/site.js";

const LEGAL =
  '<a href="mailto:hello@example.com">Write to us</a> <a href="/privacy/">Privacy</a> <a href="/legal-notice/">Legal notice</a>';

const OPERATOR = "Test Site, hello@example.com. Secretaría Anticorrupción y Buen Gobierno.";

const MARK = '<header><a href="/">Test Site</a></header>';

const DATA = '<script type="application/ld+json">{"@type":["ProfessionalService"]}</script>';

const WORDS = "word ".repeat(80);

function html(page, { url, body = "", robots } = {}) {
  const index = robots ?? (page.index ? "index" : "noindex");
  return `<!doctype html><html lang="en"><head><title>${page.title}</title>
    <meta name="viewport" content="width=device-width">
    <meta property="og:image" content="${url}/share.jpg"><meta name="description" content="${page.description}">
    <meta name="robots" content="${index}"><link rel="canonical" href="${url}${page.path}">
    </head><body>${MARK}${page.path === "/" ? DATA : ""}<main><h1>${page.title}</h1>${body}${LEGAL}<p>${OPERATOR}</p><p>${WORDS}</p></main></body></html>`;
}

/** Checks a clean built site after `change` edits its files. */
async function check({
  body,
  change = () => undefined,
  preview = false,
  facts,
  content = "real",
  legal = {},
} = {}) {
  const site = await exampleSite((data) => {
    Object.assign(data, { content }, facts && { facts });
    Object.assign(data.legal, legal);
  });
  const { url } = site.site;
  const built = Object.fromEntries(
    site.pages.map((page) => [
      `${page.path}index.html`.slice(1),
      html(page, { url, body: page.path === "/" ? body : "", robots: preview ? "noindex" : undefined }),
    ]),
  );
  const missing = { path: "/404.html", title: "Not found", description: "Nothing here", index: false };
  built["404.html"] = html(missing, { url });
  built["sitemap.xml"] = `<loc>${url}/</loc><loc>${url}/details/</loc>`;
  change(built, site);
  const contents = new Map(Object.entries(built).map(([path, text]) => [path, Buffer.from(text)]));
  const files = [...contents].map(([path, content]) => ({ path, size: content.length }));
  return staticProblems({ site, files, contents, preview }).problems;
}

const rulesOf = (problems) => [...new Set(problems.map((problem) => problem.rule))];

test("a clean site has no problems, in production and in preview", async () => {
  assert.deepEqual(await check(), []);
  assert.deepEqual(await check({ preview: true }), []);
});

const bodies = {
  "one-h1": "<h1>Another</h1>",
  "heading-order": "<h3>Skipped</h3>",
  "img-alt": '<img src="/404.html" width="1" height="1">',
  "img-size": '<img src="/404.html" alt="">',
  label: '<input name="email" placeholder="Email">',
  "empty-control": "<button><svg></svg></button>",
  "inline-code": '<p style="color:red">x</p>',
  embed: '<iframe src="/404.html"></iframe>',
  "meta-refresh": '<meta http-equiv="refresh" content="0;url=/">',
  "third-party": '<img src="https://cdn.example.net/x.png" alt="" width="1" height="1">',
  placeholder: "<p>[[PENDING: write this]]</p>",
  link: '<a href="/nowhere/">Nowhere</a>',
  "form-action": '<form action="https://forms.example.net/x"></form>',
};

for (const [rule, body] of Object.entries(bodies)) {
  test(`finds ${rule}`, async () => {
    assert.deepEqual(rulesOf(await check({ body })), [rule]);
  });
}

test("finds every way to load from another server", async () => {
  for (const body of [
    '<script src="//cdn.example.net/x.js"></script>',
    '<link rel="stylesheet" href="https://cdn.example.net/x.css">',
    '<img src="/404.html" srcset="/404.html 1x, https://cdn.example.net/2.png 2x" alt="" width="1" height="1">',
    '<img src="/404.html" srcset="/404.html 1x,https://cdn.example.net/2.png 2x" alt="" width="1" height="1">',
    '<video poster="https://cdn.example.net/x.jpg"></video>',
  ]) {
    assert.ok(rulesOf(await check({ body })).includes("third-party"), body);
  }
});

test("finds styles that load from another server, and accepts the site's own", async () => {
  const withStyles = (css) => check({ change: (built) => Object.assign(built, { "a.css": css }) });
  for (const css of [
    "a:hover{background:url(https://cdn.example.net/t.gif)}",
    '@import "//cdn.example.net/x.css";',
  ]) {
    assert.deepEqual(rulesOf(await withStyles(css)), ["third-party"], css);
  }
  const own = `/* https://example.net */ a{background:url("/a.png")}
    b{background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>")}`;
  assert.deepEqual(await withStyles(own), []);
});

test("a page or script with a capital extension is refused, because it would go unchecked", async () => {
  const change = (built) => Object.assign(built, { "Promo.HTML": "x", "tracker.JS": "x" });
  assert.deepEqual(rulesOf(await check({ change })), ["file-type"]);
});

test("finds inline scripts, handlers and javascript: addresses, but allows structured data", async () => {
  for (const body of ["<script>x()</script>", '<p onclick="x()">x</p>', '<a href=" javascript:x()">x</a>']) {
    assert.ok(rulesOf(await check({ body })).includes("inline-code"), body);
  }
  assert.deepEqual(await check({ body: '<script type="application/ld+json">{}</script>' }), []);
});

test("accepts data in a script, the start of the page as an anchor and the site's own address", async () => {
  const body = `<script type="application/json">{}</script><a href="#top">Up</a>
    <img src="https://www.example.com/404.html" alt="" width="1" height="1">`;
  assert.deepEqual(await check({ body }), []);
});

test("a title and an owner with spaces that do not break are still the same", async () => {
  const change = (built) => {
    for (const [path, text] of Object.entries(built))
      built[path] = text.replaceAll("Test Site", "Test\u00a0Site");
  };
  assert.deepEqual(await check({ change }), []);
});

test("accepts labelled fields and named controls", async () => {
  const body = `<label for="a">Name</label><input id="a"><label>Mail <input></label>
    <input aria-label="Phone"><a href="/"><img src="/404.html" alt="Home" width="1" height="1"></a>`;
  assert.deepEqual(await check({ body }), []);
});

test("finds a link to an anchor that does not exist", async () => {
  assert.deepEqual(rulesOf(await check({ body: '<a href="/details/#none">x</a>' })), ["link"]);
  assert.deepEqual(await check({ body: '<p id="here">x</p><a href="#here">x</a>' }), []);
});

test("finds numbers that nobody confirmed, in what is read and in what is heard", async () => {
  for (const body of [
    "<p>Since 1987</p>",
    '<img src="/404.html" alt="Our 1987 kiln" width="1" height="1">',
    "<table><tr><td>3</td><td>7</td></tr></table>",
    "<p>سنة ١٩٨٧</p>",
  ]) {
    assert.deepEqual(rulesOf(await check({ body })), ["unconfirmed-number"], body);
  }
  const [problem] = await check({ body: "<p>Since 1987</p>", preview: true });
  assert.equal(problem.level, "warning");
});

test("finds invented numbers in buttons, options, shared cards and false steps", async () => {
  for (const body of [
    '<input type="submit" value="Join 5000 clients">',
    '<label>Year <select><option label="Since 1987">x</option></select></label>',
    "<p>98. of our clients return</p>",
    "<h2>50) awards</h2>",
  ]) {
    assert.deepEqual(rulesOf(await check({ body })), ["unconfirmed-number"], body);
  }
  const change = (built) => {
    built["index.html"] = built["index.html"].replace(
      "</head>",
      '<meta property="og:description" content="5000 clients"></head>',
    );
  };
  assert.deepEqual(rulesOf(await check({ change })), ["unconfirmed-number"]);
});

test("the marks of a drawn scale are not facts, but a drawn claim is", async () => {
  const drawing = (text) => `<svg aria-hidden="true" viewBox="0 0 9 9"><text>${text}</text></svg>`;
  assert.deepEqual(await check({ body: drawing("1 250") }), []);
  assert.deepEqual(rulesOf(await check({ body: drawing("5000 clients") })), ["unconfirmed-number"]);
});

test("numbers inside a name are not facts", async () => {
  assert.deepEqual(await check({ body: "<p>B2B and CO2, on A4.</p>" }), []);
});

test("accepts confirmed numbers, the owner's phone and the number of a step", async () => {
  const facts = ["It costs 1,250.50 and starts at 17:30.", "منذ ١٩٨٧"];
  const body = `<h2>2. Bring boots</h2><p>From 17:30, for 1,250.50.</p><p>١٩٨٧</p>
    <script type="application/ld+json">{"x":999}</script>`;
  assert.deepEqual(await check({ body, facts }), []);
  assert.deepEqual(rulesOf(await check({ body: "<p>1.250,50</p>", facts })), ["unconfirmed-number"]);
});

test("the template's frame and tokens warn in a preview and block the real version", async () => {
  const change = (built) => {
    built["index.html"] = built["index.html"].replace("<body>", "<body><header data-draft></header>");
    built["_astro/a.css"] = ":root{--draft:tokens}";
  };
  const levels = async (preview) =>
    (await check({ change, preview })).map(({ rule, level }) => [rule, level]);
  assert.deepEqual(await levels(false), Array(2).fill(["draft", "error"]));
  assert.deepEqual(await levels(true), Array(2).fill(["draft", "warning"]));
});

test("unfinished text only warns in a preview", async () => {
  const [problem] = await check({ body: bodies.placeholder, preview: true });
  assert.equal(problem.level, "warning");
});

test("a script may be larger when the page only loads it later", async () => {
  const large = () =>
    `export const x = "${Array.from({ length: 40_000 }, (_, i) => (i * 7919).toString(36)).join("")}";`;
  const change = (first) => (built) => {
    built["index.html"] = built["index.html"].replace(
      "</body>",
      '<script type="module" src="/_astro/a.js"></script></body>',
    );
    built["_astro/a.js"] = first;
    built["_astro/b.js"] = large();
  };
  assert.deepEqual(await check({ change: change('const go=()=>import("./b.js");go();') }), []);
  assert.deepEqual(rulesOf(await check({ change: change('import{x}from"./b.js";x;') })), ["weight"]);
  for (const early of [
    '<script type="module" src="/my%20lib.js"></script>',
    '<link rel="ModulePreload" href="/my%20lib.js">',
    '<link rel="preload" as="script" href="/my%20lib.js">',
  ]) {
    const addEarly = (built) => {
      built["index.html"] = built["index.html"].replace("</head>", `${early}</head>`);
      built["my lib.js"] = large();
    };
    assert.ok(rulesOf(await check({ change: addEarly })).includes("weight"), early);
  }
});

test("ordinary words are not placeholders", async () => {
  assert.deepEqual(await check({ body: "<p>TODO INCLUIDO. Lo damos todo: barro y horno.</p>" }), []);
});

test("looks inside noscript, which visitors without scripts get", async () => {
  const body = '<noscript><img src="https://t.example.net/x.gif" alt="" width="1" height="1"></noscript>';
  assert.deepEqual(rulesOf(await check({ body })), ["third-party"]);
});

test("refuses files a host could run or read as settings, and allows ordinary ones", async () => {
  const add = (paths) => (built) => {
    for (const path of paths) built[path] = "x";
  };
  const refused = [
    "x.php",
    "promo.htm",
    "_redirects",
    "_worker.js",
    "files/.htaccess",
    ".env",
    "a/_x/b.js",
    "x",
  ];
  assert.equal((await check({ change: add(refused) })).length, refused.length);
  const allowed = ["_headers", "_astro/a.B-1_x.css", "docs/price list.pdf", ".well-known/security.txt"];
  assert.deepEqual(await check({ change: add(allowed) }), []);
});

test("finds code that could follow a visitor", async () => {
  for (const code of ["document.cookie='a=1'", "indexedDB.open('x')", "new RTCPeerConnection()"]) {
    const change = (built) => {
      built["_astro/a.js"] = `setTimeout(() => { ${code} }, 9000)`;
    };
    assert.deepEqual(rulesOf(await check({ change })), ["tracking-code"], code);
  }
});

const changes = {
  "site-map": (built) => {
    built["extra/index.html"] = built["details/index.html"];
  },
  robots: (built) => {
    built["index.html"] = built["index.html"].replace('content="index"', 'content="noindex"');
  },
  canonical: (built) => {
    built["index.html"] = built["index.html"].replace(
      'rel="canonical" href="https://www',
      'rel="canonical" href="https://old',
    );
  },
  sitemap: (built) => {
    built["sitemap.xml"] = "";
  },
  "error-page": (built) => {
    delete built["404.html"];
  },
  "legal-links": (built) => {
    built["index.html"] = built["index.html"].replace('<a href="/privacy/">Privacy</a>', "");
  },
  "site-title": (built) => {
    built["index.html"] = built["index.html"].replace("</title>", " | Test Site</title>");
  },
  "unique-title": (built) => {
    built["index.html"] = built["index.html"].replace(/<title>.*<\/title>/, "<title>Details</title>");
  },
  "html-lang": (built) => {
    built["index.html"] = built["index.html"].replace(' lang="en"', "");
  },
  weight: (built) => {
    built["big.js"] = `//${randomBytes(210_000).toString("hex")}`;
  },
};

for (const [rule, change] of Object.entries(changes)) {
  test(`finds ${rule} across the site`, async () => {
    assert.ok(rulesOf(await check({ change })).includes(rule));
  });
}

test("an example site says that it is one on every page", async () => {
  const notice = "<p data-example>An example site.</p>";
  const everywhere = (built) => {
    for (const path of Object.keys(built).filter((name) => name.endsWith(".html"))) {
      built[path] = built[path].replace("</main>", `</main>${notice}`);
    }
  };
  assert.deepEqual(await check({ content: "example", change: everywhere }), []);
  const forgotten = (built) => {
    everywhere(built);
    built["index.html"] = built["index.html"].replace(notice, "<p data-example></p>");
  };
  const problems = await check({ content: "example", change: forgotten });
  assert.deepEqual(
    problems.map(({ rule, page, level }) => [rule, page, level]),
    [["example-notice", "/", "error"]],
  );
});

test("warns about a page with hardly any text and a site without a picture to share", async () => {
  const change = (built) => {
    built["details/index.html"] = built["details/index.html"].replace(WORDS, "");
    built["index.html"] = built["index.html"].replace('property="og:image"', 'property="x"');
  };
  const problems = await check({ change });
  assert.deepEqual(
    problems.map(({ rule, level }) => `${level} ${rule}`),
    ["warning thin-page", "warning share-image"],
  );
});

test("a preview that can be indexed is an error", async () => {
  const change = (built) => {
    built["index.html"] = built["index.html"].replace('content="noindex"', 'content="index"');
  };
  assert.deepEqual(rulesOf(await check({ change, preview: true })), ["robots"]);
});

test("the legal pages name the operator and, for each country, where to complain", async () => {
  const edit = (path, from, to) => (built) => {
    built[path] = built[path].replace(from, to);
  };
  const anonymous = edit("legal-notice/index.html", "Test Site, hello@example.com.", "");
  assert.deepEqual(rulesOf(await check({ change: anonymous })), ["legal-operator"]);
  const silent = edit("privacy/index.html", "Secretaría Anticorrupción y Buen Gobierno", "un médico");
  const legal = { operator_country: "MX", audience: ["GB"] };
  const problems = await check({ change: silent, legal });
  assert.deepEqual(rulesOf(problems), ["legal-authority"]);
  assert.equal(problems.length, 2);
  assert.deepEqual(
    [...new Set((await check({ change: silent, preview: true })).map(({ level }) => level))],
    ["warning"],
  );
});

test("one authority is enough for the European Economic Area, by its name or by its address", async () => {
  const naming = (words) => (built) => {
    built["privacy/index.html"] = built["privacy/index.html"].replace("</main>", `<p>${words}</p></main>`);
  };
  const from = (operator_country) => ({ operator_country, audience: ["ES", "FR", "DE"] });
  const spanish = '<a href="https://www.aepd.es/">AEPD</a>';
  const french = "La CNIL";
  assert.deepEqual(await check({ legal: from("ES"), change: naming(spanish) }), []);
  assert.deepEqual(rulesOf(await check({ legal: from("ES"), change: naming(french) })), ["legal-authority"]);
  assert.deepEqual(await check({ legal: from("MX"), change: naming(french) }), []);
});

test("a name that several countries share needs its country, and typography does not matter", async () => {
  const naming = (words) => (built) => {
    built["privacy/index.html"] = built["privacy/index.html"].replace("</main>", `<p>${words}</p></main>`);
  };
  const found = async (audience, words) =>
    rulesOf(await check({ legal: { operator_country: "MX", audience }, change: naming(words) })).length === 0;
  const refused = [
    [["JP", "KR"], "個人情報保護委員会"],
    [["GB"], "Office of the Australian Information Commissioner"],
    [["NZ"], "Office of the Privacy Commissioner of Canada"],
    [["IE"], "Nigeria Data Protection Commission"],
    [["VN"], "Ministry of Public Security of China"],
    [["TR"], "6698 sayılı KVKK"],
    [["FR"], "European Data Protection Board"],
  ];
  for (const [audience, words] of refused) {
    assert.equal(await found(audience, words), false, words);
  }
  const accepted = [
    [["JP", "KR"], "Personal Information Protection Commission of Japan and that of South Korea"],
    [["GB"], "Information Commission (United Kingdom)"],
    [["FR"], "Commission nationale de l’informatique et des libertés"],
    [["FR"], '<a href="https://www.edpb.europa.eu/about-edpb/our-members_en">List of authorities</a>'],
    [["DE"], "Berliner Be\u00adauftragte für Datenschutz"],
    [["LU"], '<a href="https://cnpd.public.lu/fr.html">CNPD</a>'],
  ];
  for (const [audience, words] of accepted) {
    assert.equal(await found(audience, words), true, words);
  }
});

test("two pages with one title or one description are found, and so is a heavy picture", async () => {
  const problems = await check({
    change: (built, site) => {
      const [home, details] = site.pages;
      built["details/index.html"] = built["details/index.html"].replace(
        details.description,
        home.description,
      );
      built["a.jpg"] = "x".repeat(300 * 1024 + 1);
      built["b.jpg"] = "x".repeat(300 * 1024);
      built["c.txt"] = "x".repeat(400 * 1024);
    },
  });
  assert.deepEqual(
    problems.map(({ rule, page, level }) => `${rule} ${page} ${level}`),
    ["unique-description /details/ error", "image-weight /a.jpg warning"],
  );
  assert.match(problems[1].detail, /weighs 301 KB; keep it under 300 KB/);
});

test("thousands apart are one number", async () => {
  const facts = ["It has 40 003 visitors, for 40 and for 003."];
  assert.deepEqual(await check({ facts, body: "<p>40\u202f003</p>" }), []);
  const other = await check({ facts: ["From 40 to 500."], body: "<p>40 500</p>" });
  assert.deepEqual(rulesOf(other), ["unconfirmed-number"]);
});
