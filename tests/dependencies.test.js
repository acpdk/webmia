import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addedPackages,
  ageProblem,
  behindProblem,
  hasAcceptedLicense,
  lockedPackages,
} from "../scripts/check-dependencies.js";

const NOW = Date.parse("2026-02-01T00:00:00Z");

test("a lock file lists every package, nested ones too", () => {
  const packages = {
    "": { name: "root" },
    "node_modules/a": { version: "1.0.0", license: "MIT" },
    "node_modules/a/node_modules/@b/c": { version: "2.0.0" },
    "node_modules/linked": { link: true },
  };
  assert.deepEqual(lockedPackages({ packages }), [
    { name: "a", version: "1.0.0", license: "MIT" },
    { name: "@b/c", version: "2.0.0", license: "missing" },
  ]);
});

test("only accepted licenses pass, and exceptions are for one package", () => {
  const accepted = (license, name = "any") => hasAcceptedLicense({ name, license });
  assert.ok(accepted("MIT"));
  assert.ok(accepted("(MIT OR GPL-3.0-only)"));
  assert.ok(!accepted("GPL-3.0-only"));
  assert.ok(!accepted("MIT AND GPL-3.0-only"));
  assert.ok(!accepted("missing"));
  assert.ok(accepted("missing", "ssh2"));
  assert.ok(!accepted("LGPL-3.0-or-later"));
  assert.ok(accepted("Apache-2.0 AND LGPL-3.0-or-later AND MIT", "@img/sharp-wasm32"));
});

test("a new version of a known package counts as added, once", () => {
  const old = { name: "a", version: "1.0.0" };
  const updated = { name: "a", version: "1.0.1" };
  assert.deepEqual(addedPackages([old, updated, updated], [old]), [updated]);
});

test("a version needs seven days in the registry", () => {
  const entry = { name: "a", version: "1.0.0" };
  assert.equal(ageProblem(entry, { "1.0.0": "2026-01-25T00:00:00Z" }, NOW), null);
  assert.match(ageProblem(entry, { "1.0.0": "2026-01-25T00:00:01Z" }, NOW), /less than 7 days/);
  assert.match(ageProblem(entry, {}, NOW), /not in the npm registry/);
});

test("a package may stay behind its latest version for thirty days", () => {
  const entry = { name: "a", version: "1.0.0" };
  const release = (date) => ({ latest: "2.0.0", published: { "2.0.0": date } });
  assert.equal(behindProblem(entry, release("2026-01-10T00:00:00Z"), NOW), null);
  assert.match(behindProblem(entry, release("2025-12-01T00:00:00Z"), NOW), /2\.0\.0 has been out/);
  assert.equal(behindProblem({ ...entry, version: "2.0.0" }, release("2025-12-01T00:00:00Z"), NOW), null);
});
