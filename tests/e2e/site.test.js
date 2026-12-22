import assert from "node:assert/strict";
import { appendFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { buildSite } from "../../src/build.js";
import { initSite } from "../../src/init.js";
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

const rules = (report) => [...new Set(report.problems.map((problem) => problem.rule))];

async function writePendingTexts() {
  for (const page of ["", "classes/", "privacy/", "legal-notice/"]) {
    const path = join(site, "src/pages", page, "index.astro");
    await writeFile(path, (await readFile(path, "utf8")).replace(/\[\[PENDING:.*?\]\]/g, "Written text."));
  }
}

test("a new site passes as a preview with its texts pending, but not for production", async () => {
  await buildSite(site, { preview: true });
  const preview = await verifySite(site, { browser: true });
  assert.equal(preview.report.passed, true, JSON.stringify(preview.report.problems));
  assert.deepEqual(rules(preview.report), ["placeholder"]);
  assert.equal(preview.report.screenshots.length, 10);
  assert.ok((await stat(preview.report.screenshots[0])).size > 0);

  await buildSite(site);
  assert.equal((await verifySite(site)).report.passed, false);
});

test("a finished site can be published", async () => {
  await writePendingTexts();
  const build = await buildSite(site);
  const { report } = await verifySite(site, { browser: true });
  assert.deepEqual(report.problems, []);
  const verified = await requireVerified(site, "production");
  assert.equal(verified.hash, build.hash);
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
  await assert.rejects(browserProblems({ ...source, pageTimeout: 3_000 }), /keeps the browser busy/);
});
