import assert from "node:assert/strict";
import { test } from "node:test";
import { manifestSchema, planUpload, releaseId, uploadOrder } from "../src/deploy/sftp-plan.js";

const hash = (letter) => letter.repeat(64);
const file = (path, letter = "a", size = 1) => ({ path, sha256: hash(letter), size });
const manifest = (files) => ({ files });
const remote = (entries) => new Map(Object.entries(entries));

test("separates new, changed, equal and leftover files", () => {
  const plan = planUpload({
    files: [file("new"), file("changed", "b"), file("same"), file("resized")],
    manifest: manifest({
      changed: hash("a"),
      same: hash("a"),
      resized: hash("a"),
      old: hash("a"),
      gone: hash("a"),
    }),
    remote: remote({
      changed: { type: "-", size: 1 },
      same: { type: "-", size: 1 },
      resized: { type: "-", size: 9 },
      old: { type: "-", size: 1 },
    }),
  });
  assert.deepEqual(plan, {
    create: ["new"],
    replace: ["changed", "resized"],
    remove: ["old"],
    unchanged: ["same"],
    conflicts: [],
    blocked: [],
  });
});

test("a file WebmIA did not upload is a conflict unless adopted, and a folder always blocks", () => {
  const input = {
    files: [file("index.html"), file("img")],
    manifest: null,
    remote: remote({ "index.html": { type: "-", size: 5 }, img: { type: "d", size: 0 } }),
  };
  assert.deepEqual(planUpload(input).conflicts, ["index.html"]);
  assert.deepEqual(planUpload({ ...input, adopt: true }).replace, ["index.html"]);
  assert.deepEqual(planUpload({ ...input, adopt: true }).blocked, ["img"]);
});

test("names from Object.prototype are not owned by accident", () => {
  const plan = planUpload({
    files: [file("constructor")],
    manifest: manifest({}),
    remote: remote({ constructor: { type: "-", size: 1 } }),
  });
  assert.deepEqual(plan.conflicts, ["constructor"]);
});

test("a manifest cannot name files outside the site folder", () => {
  const release = releaseId(hash("a"), new Date(0));
  const build = (path) => ({ version: 1, release, complete: true, files: { [path]: hash("a") } });
  assert.equal(manifestSchema.safeParse(build("a/b.html")).success, true);
  for (const path of ["../x", "/etc/x", "a/../../x", "a\\..\\x", "C:/x", "", "a//b", "a\nb", "./a"]) {
    assert.equal(manifestSchema.safeParse(build(path)).success, false, JSON.stringify(path));
  }
});

test("pages go after their assets and .htaccess goes last", () => {
  assert.deepEqual(uploadOrder([".htaccess", "index.html", "_astro/a.css"]), [
    "_astro/a.css",
    "index.html",
    ".htaccess",
  ]);
});
