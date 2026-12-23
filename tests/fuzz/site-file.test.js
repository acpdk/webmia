import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import fc from "fast-check";
import { parse, stringify } from "yaml";
import { EXIT, WebmiaError } from "../../src/envelope.js";
import { isInside, isSafeRelativePath } from "../../src/paths.js";
import { parseSite } from "../../src/site-file.js";
import { attack, hostileText } from "../support/fuzz.js";
import { FIXTURE, sftpDeploy } from "../support/site.js";

const SOURCE = readFileSync(FIXTURE, "utf8");

/** The site, or nothing when it is refused as it should be: as bad input, never as a crash. */
function parsed(source) {
  try {
    return parseSite(source);
  } catch (cause) {
    assert.ok(cause instanceof WebmiaError, `${cause?.stack}`);
    assert.equal(cause.exit, EXIT.badInput);
    return undefined;
  }
}

/** What the rest of the code takes for granted of any site that is accepted. */
function assertSound(site) {
  const { origin, host, protocol } = new URL(site.site.url);
  assert.equal(origin, site.site.url);
  assert.equal(protocol, "https:");
  assert.match(host, /^[a-z0-9.-]+(?::\d+)?$/);
  assert.match(site.site.name, /^[a-z0-9-]+$/);
  assert.ok(!/^\s*javascript:/i.test(site.strategy.primary_action.href));
  for (const { path } of site.pages.filter((page) => page.path !== "/")) {
    assert.ok(isSafeRelativePath(path.slice(1, -1)), path);
  }
  const { sftp } = site.deploy;
  if (sftp) {
    const folders = [sftp.remote_path, sftp.state_path, sftp.preview_path].filter(Boolean);
    assert.ok(folders.every((folder) => isSafeRelativePath(folder.replace(/^\//, ""))));
    assert.ok(!isInside(sftp.state_path, sftp.remote_path));
  }
}

const leaves = (value, path = []) =>
  value !== null && typeof value === "object"
    ? Object.entries(value).flatMap(([key, inner]) => leaves(inner, [...path, key]))
    : [path];

const BASES = [
  undefined,
  sftpDeploy(),
  sftpDeploy({ preview_path: "p", preview_url: "https://p.example.com" }),
]
  .map((deploy) => ({ ...parse(SOURCE), ...(deploy && { deploy }) }))
  .map((data) => ({ data, places: leaves(data) }));

/** A valid site file with some of its values replaced by random ones. */
const damagedSite = fc.constantFrom(...BASES).chain(({ data, places }) =>
  fc
    .array(fc.tuple(fc.constantFrom(...places), fc.oneof(hostileText, fc.jsonValue())), {
      minLength: 1,
      maxLength: 3,
    })
    .map((changes) => {
      const copy = structuredClone(data);
      for (const [place, value] of changes) {
        const parent = place.slice(0, -1).reduce((inner, key) => inner?.[key], copy);
        if (parent !== null && typeof parent === "object") parent[place.at(-1)] = value;
      }
      return copy;
    }),
);

test("any text is a sound site file or bad input", () =>
  attack(
    fc.oneof(
      hostileText,
      fc.jsonValue().map((value) => stringify(value)),
    ),
    (source) => {
      const site = parsed(source);
      if (site) assertSound(site);
    },
  ));

test("a site file with random values in place of its own is sound or bad input", () =>
  attack(damagedSite, (data) => {
    const site = parsed(stringify(data));
    if (site) assertSound(site);
  }));

test("a site file cut or changed in the middle is sound or bad input", () =>
  attack(fc.tuple(fc.nat(SOURCE.length), fc.nat(40), hostileText), ([start, length, text]) => {
    const site = parsed(SOURCE.slice(0, start) + text + SOURCE.slice(start + length));
    if (site) assertSound(site);
  }));

test("an alias that grows without end is bad input", () => {
  const rows = Array.from({ length: 30 }, (_, at) => `k${at + 1}: &a${at + 1} [${`*a${at},`.repeat(9)}]`);
  assert.equal(parsed(["k0: &a0 [x]", ...rows].join("\n")), undefined);
});

test("a path that is accepted stays inside the folder it is joined to", () =>
  attack(hostileText, (path) => {
    if (isSafeRelativePath(path)) assert.ok(isInside(`root/${path}`, "root"));
  }));
