import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  ASSETS_PER_RELEASE,
  archive,
  assetName,
  download,
  isWanted,
  nextTag,
  packagesOf,
  restore,
} from "./sources.mjs";

const integrityOf = (content) => `sha512-${createHash("sha512").update(content).digest("base64")}`;
const wanted = (asset, content = asset) => ({
  asset,
  url: `https://x/${asset}`,
  integrity: integrityOf(content),
});

/** A host that keeps what it is asked to do; each address holds its last part. */
function stand(content = (url) => url.split("/").at(-1)) {
  const done = [];
  return {
    done,
    download: async (...where) => Buffer.from(content(where.at(-1))),
    create: async (tag) => done.push(tag),
    upload: async (tag, asset) => done.push(`${tag} ${asset}`),
  };
}

test("two packages never share the name of a file", () => {
  assert.equal(assetName("yaml", "2.9.1"), "yaml-2.9.1.tgz");
  assert.equal(assetName("@a/b", "1.0.0+x"), "_a__b-1.0.0_x.tgz");
});

test("each package of the lock files is kept once, but those that ask for more than their notice", () => {
  const entry = { version: "1.0.0", resolved: "https://x/a", integrity: "sha512-a", license: "MIT" };
  const lock = JSON.stringify({
    packages: {
      "": { name: "root" },
      "node_modules/a": entry,
      "node_modules/b/node_modules/a": entry,
      "node_modules/alias": { ...entry, name: "real" },
      "node_modules/linked": { link: true },
      "node_modules/old": { ...entry, license: undefined },
      "node_modules/c": { ...entry, license: "Apache-2.0 AND LGPL-3.0-or-later" },
    },
  });
  assert.deepEqual(
    packagesOf([lock, lock]).map(({ asset }) => asset),
    ["a-1.0.0.tgz", "real-1.0.0.tgz", "old-1.0.0.tgz"],
  );
});

test("the releases of a year are numbered from the second", () => {
  assert.equal(nextTag(2027), "sources-2027");
  assert.equal(nextTag(2027, "sources-2027"), "sources-2027-2");
  assert.equal(nextTag(2027, "sources-2027-9"), "sources-2027-10");
});

test("only what no release holds is uploaded, to the newest release of the year", async () => {
  const host = stand();
  const releases = new Map([
    ["sources-2026", ["a"]],
    ["sources-2027-10", ["b"]],
    ["sources-2027-2", []],
  ]);
  const packages = ["a", "b", "c"].map((asset) => wanted(asset));
  assert.equal(await archive({ packages, releases, year: 2027, host }), 1);
  assert.deepEqual(host.done, ["sources-2027-10 c"]);
});

test("a release is opened when there is none for the year, and when the last one is full", async () => {
  const host = stand();
  await archive({ packages: [wanted("a"), wanted("b")], releases: new Map(), year: 2027, host });
  assert.deepEqual(host.done, ["sources-2027", "sources-2027 a", "sources-2027 b"]);
  const full = stand();
  const releases = new Map([["sources-2027", Array(ASSETS_PER_RELEASE).fill("x")]]);
  await archive({ packages: [wanted("a")], releases, year: 2027, host: full });
  assert.deepEqual(full.done, ["sources-2027-2", "sources-2027-2 a"]);
});

test("a package that is not what the lock file names is neither uploaded nor brought back", async () => {
  const host = stand(() => "something else");
  const packages = [wanted("a")];
  await assert.rejects(archive({ packages, releases: new Map(), year: 2027, host }), /a is not what/);
  assert.deepEqual(host.done, []);
  const folder = await mkdtemp(join(tmpdir(), "webmia-sources-"));
  const releases = new Map([["sources-2027", ["a"]]]);
  await assert.rejects(restore({ packages, releases, folder, host }), /a is not what/);
  assert.deepEqual(await readdir(folder), []);
  await assert.rejects(restore({ packages, releases: new Map(), folder, host }), /No release holds a/);
  assert.equal(await restore({ packages, releases, folder, host: stand() }), 1);
  assert.equal(await readFile(join(folder, "a"), "utf8"), "a");
  await rm(folder, { recursive: true });
});

test("a download that fails is tried again, and given up after four times", async () => {
  let asked = 0;
  let failures = 3;
  const server = createServer((_request, response) => {
    asked++;
    response.statusCode = failures-- > 0 ? 503 : 200;
    response.end("a");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  assert.ok(isWanted(await download(url, { wait: 1 }), integrityOf("a")));
  assert.equal(asked, 4);
  failures = 4;
  await assert.rejects(download(url, { wait: 1 }), /answered 503/);
  server.close();
});
