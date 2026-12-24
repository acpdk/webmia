import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import {
  backupSchema,
  editedByHand,
  manifestSchema,
  planUpload,
  uploadOrder,
} from "../../src/deploy/sftp-plan.js";
import { isSafeRelativePath } from "../../src/paths.js";
import { attack, hostileText } from "../support/fuzz.js";

const RELEASE = "20260101T000000000Z-abcdef01";
const NAMES = ["index.html", "a.css", "b/c.html", ".htaccess", "constructor", "__proto__", "toString"];

const name = fc.constantFrom(...NAMES);
const hash = fc.constantFrom(..."abc").map((letter) => letter.repeat(64));
const hashes = fc
  .array(fc.tuple(name, hash))
  .map((entries) => Object.assign(Object.create(null), Object.fromEntries(new Map(entries))));
const entry = fc.oneof(
  hash.map((sha256) => ({ sha256 })),
  fc.constant({ blocked: true }),
);
const remote = fc.array(fc.tuple(name, entry)).map((entries) => new Map(entries));
const local = fc
  .array(fc.tuple(name, hash))
  .map((entries) => [...new Map(entries)].map(([path, sha256]) => ({ path, sha256 })));

test("a plan accounts for every file once, and never touches a foreign one without --adopt", () =>
  attack(
    fc.record({ files: local, owned: hashes, remote, adopt: fc.boolean() }),
    ({ files, owned, remote: server, adopt }) => {
      const plan = planUpload({ files, manifest: { files: owned }, remote: server, adopt });
      const { create, replace, remove, unchanged, conflicts, blocked, foreign } = plan;
      const decided = [...create, ...replace, ...unchanged, ...conflicts, ...blocked, ...remove];
      assert.equal(new Set(decided).size, decided.length);
      assert.ok(files.every(({ path }) => decided.includes(path)));
      const touched = [...replace, ...remove];
      assert.ok(create.every((path) => !server.has(path)));
      assert.ok(touched.every((path) => server.has(path) && !server.get(path).blocked));
      assert.ok(adopt || touched.every((path) => Object.hasOwn(owned, path)));
      assert.ok(remove.every((path) => Object.hasOwn(owned, path)));
      assert.deepEqual(
        [...foreign].sort(),
        touched.filter((path) => owned[path] !== server.get(path).sha256).sort(),
      );
    },
  ));

const loose = fc.oneof(hostileText, name, hash, fc.jsonValue());
const looseRecord = fc.dictionary(fc.oneof(hostileText, name), fc.oneof(hash, loose), { maxKeys: 4 });
const manifest = fc.record({
  version: fc.oneof(fc.constant(1), loose),
  release: fc.oneof(fc.constant(RELEASE), loose),
  root: fc.oneof(fc.constant("public"), loose),
  complete: fc.oneof(fc.boolean(), loose),
  files: looseRecord,
});

test("a record from the server is refused, or names only safe paths", () =>
  attack(
    fc.record({
      version: fc.oneof(fc.constant(1), loose),
      release: fc.oneof(fc.constant(RELEASE), loose),
      created: fc.array(fc.oneof(name, hostileText), { maxLength: 4 }),
      saved: looseRecord,
      keep: fc.oneof(fc.boolean(), loose),
      previous: fc.option(manifest),
    }),
    (record) => {
      const backup = backupSchema.safeParse(record);
      if (backup.success) {
        const { created, saved, previous } = backup.data;
        const names = [...created, ...Object.keys(saved), ...Object.keys(previous?.files ?? {})];
        assert.ok(names.every(isSafeRelativePath));
      }
      const { success, data } = manifestSchema.safeParse(record.previous);
      if (success) assert.ok(Object.keys(data.files).every(isSafeRelativePath));
    },
  ));

test("whatever is neither the new version nor the old one counts as edited by hand", () =>
  attack(
    fc.record({ files: hashes, saved: hashes, created: fc.uniqueArray(name), remote }),
    ({ files, saved, created, remote: server }) => {
      const edited = editedByHand({ manifest: { files }, backup: { created, saved }, remote: server });
      for (const path of [...created, ...Object.keys(saved)]) {
        const current = server.get(path)?.sha256;
        const isKnown = !current || [files[path], saved[path]].includes(current);
        assert.equal(edited.includes(path), !isKnown);
      }
    },
  ));

test("the upload order loses no file and leaves pages after what they use", () =>
  attack(fc.uniqueArray(name), (paths) => {
    const order = uploadOrder(paths);
    assert.deepEqual([...order].sort(), [...paths].sort());
    const first = order.findIndex((path) => path.endsWith(".html"));
    if (first >= 0) assert.ok(order.slice(first).every((path) => /\.html$|^\.htaccess$/.test(path)));
  }));
