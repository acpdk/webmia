import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { sftp } from "../src/deploy/sftp.js";
import { listDist, sha256 } from "../src/dist.js";
import { startSftpServer } from "./support/sftp-server.js";
import { exampleSite, sftpDeploy } from "./support/site.js";

let base;
let root;
let local;
let server;
let site;

before(async () => {
  base = await mkdtemp(join(tmpdir(), "webmia-sftp-"));
  root = join(base, "server");
  local = join(base, "site");
  await mkdir(root);
  process.env.WEBMIA_SFTP_PASSWORD = "test-password";
  delete process.env.WEBMIA_SFTP_KEY;
  server = await startSftpServer(root);
  site = await exampleSite((data) => {
    data.deploy = sftpDeploy({ port: server.port, host_key: server.hostKey });
  });
});

after(async () => {
  await server.close();
  await rm(base, { recursive: true });
});

beforeEach(async () => {
  server.control.failOn = () => false;
  await rm(root, { recursive: true });
  await mkdir(join(root, "public"), { recursive: true });
});

async function build(files) {
  await rm(join(local, "dist"), { recursive: true, force: true });
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(local, "dist", path, ".."), { recursive: true });
    await writeFile(join(local, "dist", path), content);
  }
  return { files: await listDist(join(local, "dist")), hash: sha256(JSON.stringify(files)) };
}

const publish = async (files, options = {}) => sftp.publish(local, site, await build(files), options);
const online = (path) => readFile(join(root, "public", path), "utf8");
const listing = async () =>
  (await readdir(join(root, "public"), { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort();

const FIRST = { "index.html": "one", "_astro/a.css": "a" };
const SECOND = { "index.html": "two!", "_astro/b.css": "b" };

test("publishes, updates, removes only its own files and rolls back twice", async () => {
  await writeFile(join(root, "public", "own.php"), "mine");
  assert.deepEqual(pick(await publish(FIRST)), { created: 2, replaced: 0, removed: 0, unchanged: 0 });
  assert.deepEqual(pick(await publish(FIRST)), { created: 0, replaced: 0, removed: 0, unchanged: 2 });
  assert.deepEqual(pick(await publish(SECOND)), { created: 1, replaced: 1, removed: 1, unchanged: 0 });
  assert.deepEqual(await listing(), ["b.css", "index.html", "own.php"]);

  await sftp.rollback(local, site, {});
  assert.equal(await online("index.html"), "one");
  assert.deepEqual(await listing(), ["a.css", "index.html", "own.php"]);
  await sftp.rollback(local, site, {});
  assert.deepEqual(await listing(), ["own.php"]);
  await assert.rejects(sftp.rollback(local, site, {}), /no backup/);
});

const pick = ({ created, replaced, removed, unchanged }) => ({ created, replaced, removed, unchanged });

test("refuses to replace foreign files, and with adopt it can give them back", async () => {
  await writeFile(join(root, "public", "index.html"), "old site");
  await assert.rejects(publish(FIRST), (cause) => {
    assert.deepEqual(cause.data.conflicts, ["index.html"]);
    return true;
  });
  assert.deepEqual(await listing(), ["index.html"]);
  await publish(FIRST, { adopt: true });
  assert.equal(await online("index.html"), "one");
  await sftp.rollback(local, site, {});
  assert.equal(await online("index.html"), "old site");
});

test("a plan changes nothing on the server", async () => {
  const plan = await sftp.plan(local, site, await build(FIRST), {});
  assert.equal(plan.created, 2);
  assert.deepEqual(await readdir(root), ["public"]);
});

test("a cut in any step of an update can be undone", async () => {
  let cuts = 0;
  for (let step = 0; step < 200; step++) {
    await rm(root, { recursive: true });
    await mkdir(join(root, "public"), { recursive: true });
    server.control.failOn = () => false;
    await publish(FIRST);
    let operations = 0;
    server.control.failOn = (operation) => operation !== "CLOSE" && operations++ >= step;
    const failed = await publish(SECOND).then(
      () => false,
      () => true,
    );
    server.control.failOn = () => false;
    if (!failed) break;
    cuts++;
    const retried = await publish(SECOND).then(
      () => true,
      (cause) => assert.match(cause.message, /interrupted/),
    );
    await sftp.rollback(local, site, {});
    assert.equal(await online("index.html"), "one", `cut at operation ${step}, retried: ${retried}`);
    assert.deepEqual(await listing(), ["a.css", "index.html"], `cut at operation ${step}`);
  }
  assert.ok(cuts > 20, `only ${cuts} cuts were tried`);
});

test("sends nothing when the server's key is unknown or different", async () => {
  for (const key of [undefined, `SHA256:${"A".repeat(43)}`]) {
    const other = structuredClone(site);
    other.deploy.sftp.host_key = key;
    await assert.rejects(sftp.check(local, other), (cause) => {
      assert.equal(cause.data.seen, server.hostKey);
      return true;
    });
  }
});

test("a tampered manifest stops the upload", async () => {
  await publish(FIRST);
  const path = join(root, "webmia-state", "production", "manifest.json");
  const manifest = JSON.parse(await readFile(path, "utf8"));
  manifest.files["../../secret"] = "a".repeat(64);
  await writeFile(path, JSON.stringify(manifest));
  await assert.rejects(publish(SECOND), /damaged/);
  assert.equal(await online("index.html"), "one");
});

test("keeps the last five backups", async () => {
  for (let version = 0; version < 7; version++) {
    await publish({ "index.html": `version ${version}` });
  }
  assert.ok((await readdir(join(root, "webmia-state", "production", "backups"))).length <= 5);
});

test("the password never appears in an error", async () => {
  process.env.WEBMIA_SFTP_PASSWORD = "canary-7391";
  try {
    await assert.rejects(sftp.check(local, site), (cause) => {
      assert.ok(!JSON.stringify([cause.message, cause.data, cause.next]).includes("canary-7391"));
      return true;
    });
  } finally {
    process.env.WEBMIA_SFTP_PASSWORD = "test-password";
  }
});
