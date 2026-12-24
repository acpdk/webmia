import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { lstat, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import ssh2 from "ssh2";
import { withRemote } from "../src/deploy/remote.js";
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
  await resetServer();
});

async function resetServer() {
  server.control.failOn = () => false;
  server.control.ignore = () => false;
  await rm(root, { recursive: true });
  await mkdir(join(root, "public"), { recursive: true });
}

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
const SECOND = { "index.html": "two", "_astro/b.css": "b" };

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

/** Runs `action` with every operation failing from number `step` on. True if it was cut. */
async function cutAt(step, action) {
  let operations = 0;
  server.control.failOn = (operation) => operation !== "CLOSE" && operations++ >= step;
  try {
    await action();
    return false;
  } catch {
    return true;
  } finally {
    server.control.failOn = () => false;
  }
}

test("small requests are sent at once, not held back by TCP", async (t) => {
  const noDelay = t.mock.method(ssh2.Client.prototype, "setNoDelay");
  await sftp.plan(local, site, await build(FIRST), {});
  assert.deepEqual(
    noDelay.mock.calls.map((call) => call.arguments),
    [[true]],
  );
});

test("a cut in any step of an update can be undone", async () => {
  let step = 0;
  for (; ; step++) {
    await resetServer();
    await publish(FIRST);
    if (!(await cutAt(step, () => publish(SECOND)))) break;
    await publish(SECOND).catch((cause) => assert.match(cause.message, /interrupted/));
    await sftp.rollback(local, site, {});
    assert.equal(await online("index.html"), "one", `cut at operation ${step}`);
    assert.deepEqual(await listing(), ["a.css", "index.html"], `cut at operation ${step}`);
  }
  assert.ok(step > 20, `only ${step} cuts were tried`);
});

test("a cut in any step of a rollback can be finished, and never goes back too far", async () => {
  let step = 0;
  for (; ; step++) {
    await resetServer();
    await publish(FIRST);
    const { release } = await publish(SECOND);
    if (!(await cutAt(step, () => sftp.rollback(local, site, {})))) break;
    const plan = await sftp.rollbackPlan(local, site, {});
    if (plan.undoes === release) await sftp.rollback(local, site, {});
    assert.equal(await online("index.html"), "one", `cut at operation ${step}`);
    assert.deepEqual(await listing(), ["a.css", "index.html"], `cut at operation ${step}`);
  }
  assert.ok(step > 20, `only ${step} cuts were tried`);
});

test("the site that was there before is never pruned", async () => {
  await writeFile(join(root, "public", "index.html"), "old site");
  const { release } = await publish(FIRST, { adopt: true });
  for (let version = 0; version < 7; version++) {
    await publish({ "index.html": `version ${version}` });
  }
  const backups = join(root, "webmia-state", "production", "backups");
  assert.equal(await readFile(join(backups, release, "files", "index.html"), "utf8"), "old site");
  assert.equal((await readdir(backups)).length, 6);
});

test("a rollback keeps a copy of what was edited by hand on the server", async () => {
  await publish(FIRST);
  await publish(SECOND);
  await writeFile(join(root, "public", "index.html"), "by hand");
  assert.deepEqual((await sftp.rollbackPlan(local, site, {})).edited_by_hand, ["index.html"]);
  const { edited_files_kept_in: folder } = await sftp.rollback(local, site, {});
  const [copy] = await readdir(join(root, folder));
  assert.equal(await readFile(join(root, folder, copy, "index.html"), "utf8"), "by hand");
  assert.equal(await online("index.html"), "one");
});

test("a repeated rollback keeps the copies of every edit", async () => {
  await publish(FIRST);
  const { release } = await publish(SECOND);
  const page = join(root, "public", "index.html");
  await writeFile(page, "first edit");
  server.control.failOn = (operation, path) =>
    operation === "OPEN" && path.endsWith("production/manifest.json.webmia-new");
  await assert.rejects(sftp.rollback(local, site, {}));
  server.control.failOn = () => false;
  await writeFile(page, "second edit");
  await sftp.rollback(local, site, {});
  const folder = join(root, "webmia-state", "production", "backups", release, "edited");
  const copies = (await readdir(folder)).map((copy) => readFile(join(folder, copy, "index.html"), "utf8"));
  assert.deepEqual((await Promise.all(copies)).sort(), ["first edit", "second edit"]);
});

test("empty files, own or foreign, are published, replaced and given back", async () => {
  await writeFile(join(root, "public", "robots.txt"), "");
  await publish({ "index.html": "", "robots.txt": "x" }, { adopt: true });
  assert.equal((await publish({ "index.html": "", "robots.txt": "x" })).unchanged, 2);
  await sftp.rollback(local, site, {});
  assert.deepEqual(await listing(), ["robots.txt"]);
  assert.equal(await online("robots.txt"), "");
});

test("a link left at a temporary name is never followed", async () => {
  await writeFile(join(root, "secret.txt"), "secret");
  await symlink("../secret.txt", join(root, "public", "index.html.webmia-new"));
  await publish(FIRST);
  assert.equal(await readFile(join(root, "secret.txt"), "utf8"), "secret");
  assert.ok((await lstat(join(root, "public", "index.html"))).isFile());
});

test("a rollback refuses a backup that was changed or replaced by a link", async () => {
  await writeFile(join(root, "secret.txt"), "one");
  await publish(FIRST);
  const { release } = await publish(SECOND);
  const saved = join(root, "webmia-state", "production", "backups", release, "files", "index.html");
  await writeFile(saved, "cut");
  await assert.rejects(sftp.rollback(local, site, {}), /backup on the server is damaged/);
  await rm(saved);
  await symlink(join(root, "secret.txt"), saved);
  await assert.rejects(sftp.rollback(local, site, {}), /backup on the server is damaged/);
  assert.equal(await online("index.html"), "two");
});

/** Runs `change` just before the first operation on `path`. */
function beforeOperation(operation, path, change) {
  let done = false;
  server.control.failOn = (current, target) => {
    if (!done && current === operation && target === path) {
      done = true;
      change();
    }
    return false;
  };
}

test("a foreign file that appears during the upload is not replaced", async () => {
  const theirs = join(root, "public", "index.html");
  beforeOperation("OPEN", "public/_astro/a.css.webmia-new", () => writeFileSync(theirs, "theirs"));
  await assert.rejects(publish(FIRST), /appeared on the server/);
  assert.equal(await online("index.html"), "theirs");
  await sftp.rollback(local, site, {});
  const copies = (await readdir(root, { recursive: true })).filter((path) =>
    /edited.*index\.html$/.test(path),
  );
  assert.equal(await readFile(join(root, copies[0]), "utf8"), "theirs");
});

test("a file that changes in dist/ after its check is not uploaded", async () => {
  const page = join(local, "dist", "index.html");
  beforeOperation("OPEN", "public/_astro/a.css.webmia-new", () => writeFileSync(page, "not checked"));
  await assert.rejects(publish(FIRST), /changed during the upload/);
  await assert.rejects(online("index.html"));
});

test("a damaged old backup does not turn a finished publication into a failure", async () => {
  const { release } = await publish({ "index.html": "version 0" });
  for (let version = 1; version < 5; version++) {
    await publish({ "index.html": `version ${version}` });
  }
  await writeFile(join(root, "webmia-state", "production", "backups", release, "backup.json"), "{");
  assert.deepEqual((await publish(FIRST)).old_backups_not_deleted, [release]);
  assert.equal(await online("index.html"), "one");
});

test("a file changed on the server with the same size is uploaded again", async () => {
  await publish(FIRST);
  await writeFile(join(root, "public", "index.html"), "bad");
  assert.equal((await publish(FIRST)).replaced, 1);
  assert.equal(await online("index.html"), "one");
});

test("a failed look-up is a failure, not a free place", async () => {
  await writeFile(join(root, "public", "index.html"), "old site");
  server.control.failOn = (operation, path) => operation === "LSTAT" && path.endsWith("public/index.html");
  await assert.rejects(publish(FIRST));
  assert.equal(await online("index.html"), "old site");
});

test("nothing is touched through a linked folder", async () => {
  await mkdir(join(root, "other"));
  await writeFile(join(root, "other", "secret.txt"), "secret");
  await symlink("../other", join(root, "public", "link"));
  await assert.rejects(publish({ "link/secret.txt": "new" }, { adopt: true }), (cause) => {
    assert.deepEqual(cause.data.not_regular_files, ["link/secret.txt"]);
    return true;
  });
  assert.equal(await readFile(join(root, "other", "secret.txt"), "utf8"), "secret");
});

test("a server that stops answering ends in an error", async () => {
  server.control.ignore = (operation) => operation === "LSTAT";
  const wait = withRemote(site.deploy.sftp, (remote) => remote.lstat("public"), { timeout: 200 });
  await assert.rejects(wait, /stopped answering/);
});

test("a server that accepts the login and then goes silent ends in an error", async () => {
  server.control.ignore = (operation) => operation === "SFTP";
  const wait = withRemote(site.deploy.sftp, () => undefined, { connectTimeout: 300 });
  await assert.rejects(wait, /stopped answering/);
});

test("a dropped connection prints nothing of its own", async (t) => {
  const print = t.mock.method(console, "log", () => undefined);
  const wait = withRemote(site.deploy.sftp, async (remote) => {
    server.control.drop();
    await remote.lstat("public");
  });
  await assert.rejects(wait);
  assert.equal(print.mock.callCount(), 0);
});

test("a name the server's records could not hold is refused before uploading", async () => {
  await assert.rejects(publish({ "a\\b.txt": "x" }), /plain name/);
});

test("sends nothing when the server's key is unknown or different", async () => {
  for (const key of [undefined, `SHA256:${"A".repeat(43)}`]) {
    const other = structuredClone(site);
    other.deploy.sftp.host_key = key;
    const before = server.control.logins;
    await assert.rejects(sftp.check(local, other), (cause) => {
      assert.equal(cause.data.seen, server.hostKey);
      return true;
    });
    assert.equal(server.control.logins, before);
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

test("a record on the server is read up to its limit, and no further", async () => {
  await publish(FIRST);
  const path = join(root, "webmia-state", "production", "manifest.json");
  const record = await readFile(path, "utf8");
  await writeFile(path, record.padEnd(5_000_000));
  await publish(SECOND);
  for (const size of [5_000_001, 50_000_000]) {
    await writeFile(path, record.padEnd(size));
    await assert.rejects(publish(FIRST), /damaged/);
  }
  assert.equal(await online("index.html"), "two");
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

test("two sites that share a state folder, or a site that moves, never touch each other's files", async () => {
  await mkdir(join(root, "other"));
  await writeFile(join(root, "other", "index.html"), "someone else's");
  await publish(FIRST);
  const moved = { ...site, deploy: { ...site.deploy, sftp: { ...site.deploy.sftp, remote_path: "other" } } };
  const files = await build(SECOND);
  await assert.rejects(sftp.publish(local, moved, files, {}), /about public, not other/);
  await assert.rejects(sftp.rollback(local, moved, {}), /about public, not other/);
  assert.equal(await readFile(join(root, "other", "index.html"), "utf8"), "someone else's");
  assert.equal(await online("index.html"), "one");
});

test("of two publications at the same time, one fails and says so", async () => {
  await publish(FIRST);
  const files = await build(SECOND);
  const both = await Promise.allSettled([
    sftp.publish(local, site, files, {}),
    sftp.publish(local, site, files, {}),
  ]);
  assert.ok(both.some(({ status }) => status === "rejected"));
});
