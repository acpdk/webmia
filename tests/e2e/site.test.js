import assert from "node:assert/strict";
import { appendFile, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { buildSite } from "../../src/build.js";
import { initSite } from "../../src/init.js";
import { packSite } from "../../src/pack/index.js";
import { run } from "../../src/process.js";
import { browserProblems } from "../../src/verify/browser.js";
import { requireVerified, verifySite } from "../../src/verify/index.js";
import { FIXTURE } from "../support/site.js";

let base;
let site;
let home;

before(async () => {
  base = await mkdtemp(join(tmpdir(), "webmia-e2e-"));
  site = join(base, "site");
  home = join(site, "src/pages/index.astro");
  await initSite(site, FIXTURE);
  await run("npm", ["ci", "--ignore-scripts"], { cwd: site });
});
after(() => rm(base, { recursive: true }));

const details = (report, rule) =>
  report.problems.filter((problem) => problem.rule === rule).map((problem) => problem.detail);

/** Does the least that turns the template's draft into a site: its frame, its tokens and a picture. */
async function finishDesign() {
  for (const [path, mark, clean] of [
    ["components/Header.astro", " data-draft>", ">"],
    ["components/Footer.astro", " data-draft>", ">"],
    ["styles/tokens.css", "--draft: tokens;", ""],
  ]) {
    const file = join(site, "src", path);
    await writeFile(file, (await readFile(file, "utf8")).replace(mark, clean));
  }
  const picture = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 6"><path d="M0 0h9v6H0z"/></svg>';
  await writeFile(join(site, "public/lead.svg"), picture);
  await writeFile(join(site, "public/share.jpg"), "");
  await writeFile(
    join(site, "src/styles/home.css"),
    `.lead { width: 100%; } .section { padding-block: 0; }
    @supports (animation-timeline: view()) { .lead { animation: grow 1ms linear both; animation-timeline: view(); } }`,
  );
  const source = await readFile(home, "utf8");
  const image = '<img class="lead" src="/lead.svg" alt="" width="900" height="600">';
  await writeFile(
    home,
    source.replace("---\n", '---\nimport "#src/styles/home.css";\n').replace("<h1>", `${image}<h1>`),
  );
}

/** Nobody composes the pages of this test, so what only a composition can avoid is left out. */
const UNCOMPOSED = ["empty-area", "late-heading", "first-sight", "no-way-on"];
const composed = (report) => report.problems.filter(({ rule }) => !UNCOMPOSED.includes(rule));

const rules = (report) => [...new Set(composed(report).map((problem) => problem.rule))];

async function writePendingTexts() {
  for (const page of ["", "details/", "privacy/", "legal-notice/"]) {
    const path = join(site, "src/pages", page, "index.astro");
    await writeFile(
      path,
      (await readFile(path, "utf8"))
        .replace(/\[\[PENDING: where to complain.*?\]\]/g, "Secretaría Anticorrupción y Buen Gobierno")
        .replace(/\[\[PENDING: heading.*?\]\]/g, "Written heading")
        .replace(/\[\[PENDING:.*?\]\]/g, "Written text. ".repeat(45)),
    );
  }
}

const WARNED = ["draft", "first-screen", "legal-authority", "placeholder", "share-image", "thin-page"];

test("a new site passes as a preview with its texts pending, but not for production", async () => {
  await buildSite(site, { preview: true });
  const preview = await verifySite(site, { browser: true });
  assert.equal(preview.report.passed, true, JSON.stringify(preview.report.problems));
  assert.deepEqual(rules(preview.report).sort(), WARNED);
  assert.equal(preview.report.screenshots.length, 10);
  assert.ok((await stat(join(site, preview.report.screenshots[0]))).size > 0);

  await buildSite(site);
  assert.equal((await verifySite(site)).report.passed, false);
});

test("a finished site can be published", async () => {
  await writePendingTexts();
  await finishDesign();
  const build = await buildSite(site);
  const { report } = await verifySite(site, { browser: true });
  assert.deepEqual(composed(report), []);
  const screens = await readdir(join(site, ".webmia/screenshots/screens"));
  assert.ok(
    ["_home-mobile-01.png", "_home-desktop-1920.png"].every((name) => screens.includes(name)),
    screens.join(),
  );
  const verified = await requireVerified(site, "production");
  assert.equal(verified.hash, build.hash);
});

test("one page can be checked while it is designed, but that does not allow publishing", async () => {
  const { report } = await verifySite(site, { browser: true, page: "/details/" });
  assert.equal(report.pages, 1);
  assert.ok(report.not_opened > 0);
  assert.deepEqual([report.passed, report.screenshots.length], [true, 2]);
  await assert.rejects(requireVerified(site, "production"));
  await assert.rejects(verifySite(site, { browser: true, page: "/other/" }), /not a page/);
});

test("the menu has only the pages with a label, and the script decides the direction and spacing", async () => {
  const siteFile = join(site, "site.yaml");
  const real = await readFile(siteFile, "utf8");
  const latin = await readFile(join(site, "dist/index.html"), "utf8");
  assert.match(latin, /<html[^>]* data-tight/);
  assert.match(latin, /<header.*<a href="\/details\/"[^>]*>\s*More\s*<\/a>.*<\/header>/s);
  assert.doesNotMatch(latin, /<header.*href="\/privacy\/".*<\/header>/s);
  await writeFile(siteFile, real.replace("language: en", "language: ur-PK"));
  await buildSite(site, { preview: true });
  assert.match(
    await readFile(join(site, "dist/index.html"), "utf8"),
    /<html lang="ur-PK" dir="rtl"(?! data-tight)/,
  );
  await writeFile(siteFile, real);
});

test("a verified site is packed for every platform, without the settings of another", async () => {
  await buildSite(site);
  await verifySite(site, { browser: true });
  const { data } = await packSite(site, {}, ["all"]);
  for (const { platform, folder, zip } of data.packages) {
    const files = await readdir(join(site, folder), { recursive: true });
    assert.ok(
      files.some((path) => /(?:^|\/)privacy\/index\.html$/.test(path)),
      platform,
    );
    assert.equal(files.includes("_headers"), ["cloudflare", "netlify"].includes(platform), platform);
    assert.ok((await stat(join(site, zip))).size > 0);
  }
  const folder = join(site, "release/vercel");
  await mkdir(join(folder, ".vercel"));
  await writeFile(join(folder, "old.html"), "x");
  await packSite(site, {}, ["vercel"]);
  const left = await readdir(folder);
  assert.ok(left.includes(".vercel") && !left.includes("old.html"));
});

test("an example site says so at the end of every page, and shares its picture", async () => {
  const siteFile = join(site, "site.yaml");
  const real = await readFile(siteFile, "utf8");
  await writeFile(siteFile, `${real}\ncontent: example\n`);
  await buildSite(site);
  const { report } = await verifySite(site);
  assert.deepEqual(details(report, "example-notice"), []);
  assert.deepEqual(details(report, "share-image"), []);
  assert.match(await readFile(join(site, "dist/privacy/index.html"), "utf8"), /data-example.*invented/s);
  await writeFile(siteFile, real);
});

test("the home page needs a picture, unless the site is only letters by choice", async () => {
  const withPicture = await readFile(home, "utf8");
  const answers = await readFile(join(site, "site.yaml"), "utf8");
  await writeFile(home, withPicture.replace(/<img.*?>/, ""));
  await buildSite(site);
  const plain = (await verifySite(site, { browser: true })).report;
  assert.deepEqual(rules(plain), ["first-screen"], JSON.stringify(plain.problems));

  await writeFile(join(site, "site.yaml"), answers.replace("design:\n", "design:\n  imagery: type\n"));
  await buildSite(site);
  assert.deepEqual(composed((await verifySite(site, { browser: true })).report), []);
  await writeFile(join(site, "site.yaml"), answers);
  await writeFile(home, withPicture);
});

test("the build keeps the template's styles in a layer and animations tied to the scroll", async () => {
  const css = await Promise.all(
    (await readdir(join(site, "dist/_astro")))
      .filter((name) => name.endsWith(".css"))
      .map((name) => readFile(join(site, "dist/_astro", name), "utf8")),
  );
  assert.ok(css.some((styles) => /@layer base\s*\{/.test(styles)));
  assert.ok(css.some((styles) => /animation: grow[^;]*both;\s*animation-timeline: view\(\)/.test(styles)));
});

test("the browser finds cookies, storage, blocked requests, overflow, contrast and script errors", async () => {
  await writeFile(
    join(site, "public/tracker.js"),
    `document.cookie = "id=1; domain=example.com";
     indexedDB.open("visitor");
     localStorage.setItem("id", "1");
     navigator.storage.getDirectory().then((root) => root.getFileHandle("visitor-file", { create: true }));
     fetch("https://tracker.invalid/collect").catch(() => undefined);
     document.body.insertAdjacentHTML("beforeend", '<p class="broken">Pale and wide</p>');
     document.body.insertAdjacentHTML("beforeend", '<img src="/%E0%A4%A.png" alt="">');
     setInterval(() => fetch("/robots.txt"), 200);
     throw new Error("broken script");`,
  );
  await appendFile(
    join(site, "src/styles/base.css"),
    ".broken { width: 3000px; max-width: none; color: #ddd; }\n",
  );
  const source = await readFile(home, "utf8");
  await writeFile(home, source.replace("</Base>", '<script is:inline src="/tracker.js"></script></Base>'));
  await buildSite(site);
  const { report } = await verifySite(site, { browser: true });
  const found = rules(report);
  assert.ok(details(report, "storage").some((detail) => detail.includes("visitor")));
  assert.ok(details(report, "storage").some((detail) => detail.includes("visitor-file")));
  for (const rule of ["cookies", "storage", "tracking-code", "console", "overflow", "axe", "script-error"]) {
    assert.ok(found.includes(rule), `${rule} is not in ${found}`);
  }
});

test("a page that never stops working ends in an error", async () => {
  const dist = join(base, "busy");
  await mkdir(dist);
  await writeFile(join(dist, "index.html"), '<script src="/busy.js"></script>');
  await writeFile(join(dist, "busy.js"), 'addEventListener("load", () => setTimeout(() => { for (;;); }))');
  const files = [{ path: "index.html" }, { path: "busy.js" }];
  const screenshots = join(base, "screenshots");
  const source = { origin: "https://example.com", dist, files, addresses: ["/"], screenshots };
  await assert.rejects(browserProblems({ ...source, pageTimeout: 3_000 }), /did not finish in 3 s/);
});
