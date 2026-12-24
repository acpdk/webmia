import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { distHash, listDist } from "../src/dist.js";
import { isInside, isSafeRelativePath } from "../src/paths.js";

let base;
before(async () => {
  base = await mkdtemp(join(tmpdir(), "webmia-dist-"));
});
after(() => rm(base, { recursive: true }));

test("a build is listed in order, folders included, and its hash changes with any file", async () => {
  await mkdir(join(base, "one", "b"), { recursive: true });
  for (const path of ["c.html", "b/z.css", "b/a.css", "a.html"])
    await writeFile(join(base, "one", path), path);
  const files = await listDist(join(base, "one"));
  assert.deepEqual(
    files.map(({ path }) => path),
    ["a.html", "b/a.css", "b/z.css", "c.html"],
  );
  const hash = distHash(files);
  await writeFile(join(base, "one", "a.html"), "changed");
  assert.notEqual(distHash(await listDist(join(base, "one"))), hash);
});

test("a build with a link or a name that is not plain is refused, and so is none", async () => {
  await mkdir(join(base, "two"));
  await symlink("/etc/hosts", join(base, "two", "a.html"));
  await assert.rejects(listDist(join(base, "two")), /not a regular file/);
  await mkdir(join(base, "three"));
  await writeFile(join(base, "three", "a\\b"), "");
  await assert.rejects(listDist(join(base, "three")), /not a regular file/);
  await assert.rejects(listDist(join(base, "none")), { exit: 2 });
});

test("a safe path is plain and relative", () => {
  for (const path of ["a", "a b/c.html", ".well-known/x", "..a/b..", "é"]) {
    assert.equal(isSafeRelativePath(path), true, path);
  }
  const unsafe = [
    "",
    undefined,
    1,
    "/a",
    "a/",
    "a//b",
    ".",
    "a/./b",
    "..",
    "a/../b",
    "a\\b",
    "C:x",
    "a\nb",
    "a\x7f",
  ];
  for (const path of unsafe) {
    assert.equal(isSafeRelativePath(path), false, String(path));
  }
});

test("a folder is inside itself and those above it, and no other", () => {
  for (const [inner, outer] of [
    ["a", "a"],
    ["a/", "a"],
    ["a/b", "a"],
    ["/a/b", "/"],
  ]) {
    assert.equal(isInside(inner, outer), true, `${inner} ${outer}`);
  }
  for (const [inner, outer] of [
    ["a", "a/b"],
    ["ab", "a"],
    ["a/../b", "a"],
    [".", "a"],
  ]) {
    assert.equal(isInside(inner, outer), false, `${inner} ${outer}`);
  }
});
