import assert from "node:assert/strict";
import dns from "node:dns/promises";
import { appendFile, chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, afterEach, before, beforeEach, mock, test } from "node:test";
import { writeState } from "../src/build.js";
import { cloudflare, publishedVersions, versionBefore, wranglerConfig } from "../src/deploy/cloudflare.js";
import { deployRollback, deployUpload } from "../src/deploy/index.js";
import { distHash, listDist, sha256 } from "../src/dist.js";
import { headersFile, SECURITY_HEADERS } from "../src/headers.js";
import { liveProblems } from "../src/verify/live.js";
import { exampleSite, siteSource } from "./support/site.js";

const PATH = process.env.PATH;
const OLDER = "0b1c2d3e-1111-2222-3333-444455550000";
const VERSION = "0b1c2d3e-1111-2222-3333-444455556666";
let base;
let site;

const deployment = (version_id, day) => ({
  created_on: `2026-01-0${day}T00:00:00Z`,
  versions: [{ version_id, percentage: 100 }],
});
const HISTORY = [deployment(OLDER, 1), deployment(VERSION, 2)];

/** Puts a stand-in for npx first in PATH: it records its arguments and answers like Wrangler. */
async function fakeWrangler(script, history = HISTORY) {
  const bin = join(base, "bin");
  await mkdir(bin, { recursive: true });
  const code = `#!${process.execPath}
const fs = require("node:fs");
fs.appendFileSync(${JSON.stringify(join(base, "calls"))}, JSON.stringify(process.argv.slice(2)) + "\\n");
const report = (event) => fs.appendFileSync(process.env.WRANGLER_OUTPUT_FILE_PATH, JSON.stringify(event) + "\\n");
if (process.argv.includes("list")) { console.log(${JSON.stringify(JSON.stringify(history))}); process.exit(); }
${script}`;
  await writeFile(join(bin, "npx"), code);
  await chmod(join(bin, "npx"), 0o755);
  process.env.PATH = `${bin}:${PATH}`;
}

/** What was asked of Wrangler, without the questions that change nothing. */
const calls = async () => (await everyCall()).filter(([command]) => command !== "deployments");

const everyCall = async () =>
  (await readFile(join(base, "calls"), "utf8").catch(() => ""))
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line).slice(2));

beforeEach(async () => {
  mock.method(dns, "resolve", async () => []);
  base = await mkdtemp(join(tmpdir(), "webmia-deploy-"));
  site = join(base, "site");
  await mkdir(join(site, "dist"), { recursive: true });
  await writeFile(join(site, "site.yaml"), await siteSource());
  await writeFile(join(site, "dist", "index.html"), "<h1>Hi</h1>");
});
afterEach(async () => {
  mock.restoreAll();
  process.env.PATH = PATH;
  await rm(base, { recursive: true });
});

async function markVerified({ mode = "production", browser = true, passed = true } = {}) {
  const hash = distHash(await listDist(join(site, "dist")));
  const site_file = sha256(await readFile(join(site, "site.yaml")));
  await writeState(site, "build.json", { mode, hash, site_file });
  await writeState(site, "verify.json", { mode, browser, passed, hash, site_file });
}

test("nothing is published unless this exact build passed in a browser", async () => {
  await fakeWrangler("");
  const publish = () => deployUpload(site, { preview: false, yes: true });
  await assert.rejects(publish(), /not been built/);
  await markVerified({ mode: "preview" });
  await assert.rejects(publish(), /preview build/);
  await markVerified({ browser: false });
  await assert.rejects(publish(), /in a browser/);
  await markVerified({ passed: false });
  await assert.rejects(publish(), /did not pass/);
  await markVerified();
  await writeFile(join(site, "dist", "index.html"), "<h1>Changed</h1>");
  await assert.rejects(publish(), /changed after/);
  await markVerified();
  await appendFile(join(site, "site.yaml"), "# changed\n");
  await assert.rejects(publish(), /changed after/);
  assert.deepEqual(await calls(), []);
});

test("a report made for another site.yaml does not count", async () => {
  await fakeWrangler("");
  await markVerified();
  await writeFile(join(site, "site.yaml"), `${await siteSource()}\n# changed\n`);
  const site_file = sha256(await readFile(join(site, "site.yaml")));
  const hash = distHash(await listDist(join(site, "dist")));
  await writeState(site, "build.json", { mode: "production", hash, site_file });
  await assert.rejects(deployUpload(site, { yes: true }), /not been verified/);
});

test("without --yes, publishing and rolling back only show the plan", async () => {
  await fakeWrangler("");
  await markVerified();
  const upload = await deployUpload(site, { preview: false, yes: false });
  assert.equal(upload.data.plan.changes_live_site, true);
  assert.match(upload.next[0], /approve/);
  await deployRollback(site, { yes: false });
  assert.deepEqual(await calls(), []);
});

test("publish and preview call Wrangler and read its report", async () => {
  await fakeWrangler(`
    if (process.argv.includes("versions")) report({ type: "version-upload", version_id: "${VERSION}", preview_url: "https://p.example.workers.dev" });
    else report({ type: "deploy", version_id: "${VERSION}", targets: ["https://www.example.com"] });`);
  await markVerified();
  const published = await deployUpload(site, { preview: false, yes: true });
  assert.equal(published.data.version, VERSION);
  await markVerified({ mode: "preview" });
  const preview = await deployUpload(site, { preview: true, yes: true });
  assert.equal(preview.data.url, "https://p.example.workers.dev");
  assert.match(preview.next[0], /--preview --url https:\/\/p\.example/);
  assert.deepEqual(await calls(), [
    ["deploy", "--config", join(".webmia", "wrangler.json")],
    ["versions", "upload", "--config", join(".webmia", "wrangler.json")],
  ]);
});

test("Wrangler without a report or without a session is a failure", async () => {
  await fakeWrangler("");
  await markVerified();
  await assert.rejects(deployUpload(site, { preview: false, yes: true }), /without reporting/);
  process.env.PATH = join(base, "empty");
  await assert.rejects(cloudflare.check(site), { exit: 3 });
  await fakeWrangler("console.log(JSON.stringify({ loggedIn: false })); process.exitCode = 1;");
  await assert.rejects(cloudflare.check(site), { exit: 2 });
});

test("a rollback target must be a version id, never an option", async () => {
  await fakeWrangler("");
  await assert.rejects(deployRollback(site, { yes: true, to: "--name=other" }), { exit: 2 });
  await deployRollback(site, { yes: true, to: VERSION });
  assert.deepEqual((await calls())[0].slice(0, 2), ["rollback", VERSION]);
});

test("a domain in use is not taken over unless it is adopted", async () => {
  await fakeWrangler(`report({ type: "deploy", version_id: "${VERSION}", targets: [] });`, []);
  await markVerified();
  dns.resolve.mock.mockImplementation(async (_host, type) => (type === "A" ? ["192.0.2.1"] : []));
  for (const yes of [false, true]) {
    await assert.rejects(deployUpload(site, { yes }), (cause) => {
      assert.match(cause.message, /already in use/);
      assert.deepEqual(cause.data.records, ["A 192.0.2.1"]);
      return true;
    });
  }
  assert.deepEqual(await calls(), []);
  await deployUpload(site, { yes: true, adopt: true });
  assert.equal((await calls()).length, 1);
});

test("only a first publication on the person's own domain looks at what is there", async () => {
  await fakeWrangler(`report({ type: "other" }); report({ type: "deploy", version_id: "${VERSION}" });`);
  await markVerified();
  dns.resolve.mock.mockImplementation(async (_host, type) => (type === "A" ? ["192.0.2.1"] : []));
  const { plan } = (await deployUpload(site, { yes: false })).data;
  assert.equal(plan.dns, "points www.example.com at the Worker");
  assert.deepEqual(plan.domain_points_today_to, ["A 192.0.2.1"]);
  assert.equal(plan.worker_last_published, "2026-01-02T00:00:00Z");
  assert.equal((await deployUpload(site, { yes: true })).data.version, VERSION);

  const lookUps = dns.resolve.mock.callCount();
  const free = await exampleSite((data) => {
    data.deploy.custom_domain = false;
    data.site.url = "https://test-site.someone.workers.dev";
  });
  assert.equal((await cloudflare.plan(site, free, {}, {})).dns, "no change");
  const preview = await cloudflare.plan(site, await exampleSite(), {}, { preview: true });
  assert.equal(preview.dns, "no change");
  assert.equal(dns.resolve.mock.callCount(), lookUps);
});

test("a domain without records is free, and one that cannot be looked up stops the publication", async () => {
  await fakeWrangler("", []);
  const plan = async () => cloudflare.plan(site, await exampleSite(), {}, {});
  dns.resolve.mock.mockImplementation(async () => {
    throw Object.assign(new Error("none"), { code: "ENOTFOUND" });
  });
  assert.deepEqual((await plan()).domain_points_today_to, []);
  assert.equal((await plan()).worker_last_published, "never");
  dns.resolve.mock.mockImplementation(async () => {
    throw Object.assign(new Error("later"), { code: "ESERVFAIL" });
  });
  await assert.rejects(plan(), /Could not look up/);
});

test("a Worker that does not exist has no history, and any other failure stops", async () => {
  const answer = (text) => fakeWrangler("").then(() => failList(text));
  const failList = (text) =>
    writeFile(
      join(base, "bin", "npx"),
      `#!${process.execPath}\nconsole.error(${JSON.stringify(text)}); process.exit(1);`,
    );
  await answer("This Worker does not exist [code: 10007]");
  await assert.rejects(deployRollback(site, { yes: false }), /no version before/);
  await answer("Authentication error [code: 10000]");
  await assert.rejects(deployRollback(site, { yes: false }), /exited with 1/);
});

test("of a deployment shared by two versions, the one most visitors got counts", () => {
  const versions = [
    { version_id: OLDER, percentage: 10 },
    { version_id: VERSION, percentage: 90 },
  ];
  const of = (list) => publishedVersions(JSON.stringify([{ created_on: "2026", versions: list }]));
  assert.deepEqual(of(versions), [{ date: "2026", version: VERSION }]);
  assert.deepEqual(of(versions.toReversed()), [{ date: "2026", version: VERSION }]);
  assert.throws(() => of([]), /did not say what/);
});

test("the account is named, and an answer that says nothing is a failure", async () => {
  await fakeWrangler('console.log(JSON.stringify({ loggedIn: true, accounts: [{ name: "Mine" }] }));');
  assert.deepEqual(await cloudflare.check(site), { accounts: ["Mine"] });
  await fakeWrangler("console.log(JSON.stringify({ loggedIn: true }));");
  assert.deepEqual(await cloudflare.check(site), { accounts: [] });
  await fakeWrangler("console.log('hello');");
  await assert.rejects(cloudflare.check(site), /which account/);
});

test("a preview without an address is a failure", async () => {
  await fakeWrangler(`report({ type: "version-upload", version_id: "${VERSION}" });`);
  await assert.rejects(cloudflare.preview(site, await exampleSite()), /without a preview address/);
});

test("a rollback names its version, and a second one goes further back", async () => {
  await fakeWrangler("");
  assert.equal((await deployRollback(site, { yes: false })).data.plan.to, OLDER);
  await deployRollback(site, { yes: true });
  assert.deepEqual((await calls())[0].slice(0, 2), ["rollback", OLDER]);
  const history = (...versions) => versions.map((version) => ({ version }));
  assert.equal(versionBefore(history("a", "b", "c", "b")), "a");
  assert.equal(versionBefore(history("a", "b", "a")), undefined);
  assert.equal(versionBefore(history("a", "b", "a", "c")), "a");
});

test("no program receives the passwords of the hosting", async () => {
  process.env.WEBMIA_SFTP_PASSWORD = "canary";
  await fakeWrangler("require('fs').writeFileSync('env', JSON.stringify(process.env));");
  await cloudflare.rollback(site, await exampleSite(), { to: VERSION });
  delete process.env.WEBMIA_SFTP_PASSWORD;
  assert.ok(!(await readFile(join(site, "env"), "utf8")).includes("canary"));
});

test("a preview rollback never touches the live site", async () => {
  await fakeWrangler("");
  await assert.rejects(deployRollback(site, { yes: true, preview: true }), { exit: 2 });
  assert.deepEqual(await calls(), []);
  assert.equal((await deployRollback(site, { yes: false })).data.plan.changes_live_site, true);
});

test("the custom domain is asked for only when site.yaml says so", async () => {
  const free = await exampleSite((data) => {
    data.deploy.custom_domain = false;
    data.site.url = "https://test-site.someone.workers.dev";
  });
  assert.equal(wranglerConfig(free).routes, undefined);
  assert.equal(wranglerConfig(free).workers_dev, true);
  assert.deepEqual(wranglerConfig(await exampleSite()).routes, [
    { pattern: "www.example.com", custom_domain: true },
  ]);
});

test("both hosts get every security header", () => {
  for (const target of ["cloudflare", "sftp"]) {
    const { content } = headersFile(target);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      assert.ok(content.includes(name) && content.includes(value), `${target} ${name}`);
    }
  }
});

let web;
let answer;
before(async () => {
  web = createServer((request, response) => answer(request, response));
  await new Promise((resolve) => web.listen(0, "127.0.0.1", resolve));
});
after(() => {
  web.close();
  web.closeAllConnections();
});

test("the live check finds what a visitor would get wrong", async () => {
  const example = await exampleSite();
  const origin = `http://127.0.0.1:${web.address().port}`;
  const rules = async (preview) => [
    ...new Set((await liveProblems(example, { origin, preview })).map((problem) => problem.rule)),
  ];
  const serve = ({ headers = SECURITY_HEADERS, robots, title, missing = 404 }) => {
    answer = (request, response) => {
      const page = example.pages.find((candidate) => candidate.path === request.url);
      response.writeHead(page ? 200 : missing, { ...headers });
      const content = robots ?? (page?.index ? "index" : "noindex");
      response.end(`<title>${title ?? page?.title}</title><meta name="robots" content="${content}">`);
    };
  };
  serve({});
  assert.deepEqual(await rules(false), ["live-https"]);
  serve({ headers: {}, robots: "index", title: "Old", missing: 200 });
  assert.deepEqual(await rules(true), [
    "live-title",
    "live-robots",
    "live-headers",
    "live-404",
    "live-https",
  ]);
  answer = (_request, response) => response.writeHead(302, { location: "https://parked.invalid/" }).end();
  assert.ok((await rules(false)).includes("live-connection"));
});
