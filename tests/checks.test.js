import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isMaintainerOnly } from "../.github/scripts/contribution-gate.mjs";
import { attacks, failOpen, plainComments, silentErrors } from "../scripts/checks/code.js";
import { brokenLinks, guarantees, limitRows, limits } from "../scripts/checks/documents.js";
import { repositoryFiles } from "../scripts/checks/files.js";
import { installScripts, shrinkwraps, unusedPackages, versions } from "../scripts/checks/packages.js";
import { skills } from "../scripts/checks/skills.js";
import { conflictMarkers, hiddenCharacters, longFiles } from "../scripts/checks/text.js";
import { workflows } from "../scripts/checks/workflows.js";
import { doubled } from "../scripts/limits.js";
import { changedRanges } from "../scripts/mutants.js";

const filesOf = (files) => new Map(Object.entries(files));
const lines = (count) => "x\n".repeat(count - 1);

/** The check finds something in each of `wrong` and nothing in any of `right`. */
function assertFinds(check, path, { wrong, right }) {
  for (const text of wrong) assert.equal(check(filesOf({ [path]: text })).length, 1, JSON.stringify(text));
  for (const text of right) assert.deepEqual(check(filesOf({ [path]: text })), [], JSON.stringify(text));
}

test("finds characters nobody sees, in the text and in the name", () => {
  assertFinds(hiddenCharacters, "a.md", {
    wrong: [
      "a\u202eb",
      "\u200b",
      "\u2066",
      "\ufeff",
      "\u00ad",
      "\u3164",
      "\u2800",
      "\ufe0f",
      "\u{e0041}",
      "\0",
      "a\rb",
    ],
    right: ["a\tb\r\nc", "é ñ ٣ 漢", "\u00a0"],
  });
  assert.equal(hiddenCharacters(filesOf({ "a\u200b.md": null })).length, 1);
});

test("finds conflicts nobody solved", () => {
  assertFinds(conflictMarkers, "a.txt", {
    wrong: [`${"<".repeat(7)} HEAD`, "=".repeat(7), `${">".repeat(7)} main`],
    right: ["=".repeat(8), `a ${"<".repeat(7)} b`],
  });
});

test("finds files too long to read", () => {
  assertFinds(longFiles, "src/a.js", { wrong: [lines(501)], right: [lines(500)] });
  assertFinds(longFiles, "docs/a.md", { wrong: [lines(801)], right: [lines(800)] });
});

test("finds plain comments, and accepts documentation, reasons and what tools read", () => {
  assertFinds(plainComments, "src/a.js", {
    wrong: ["// why", `const a = 1; ${"/".repeat(2)} why`, "// Discarded:", "// biome-ignore lint/x"],
    right: [
      "/** Why. */",
      "// Discarded: it ended before.",
      "// biome-ignore lint/x: generated",
      "// Stryker disable next-line all: the same",
      'const url = "https://example.com";',
    ],
  });
});

test("finds errors dropped without a reason, and what is missing taken for true", () => {
  assertFinds(silentErrors, "src/a.js", {
    wrong: ["try {\n} catch {\n}", "await a.catch(() => undefined);"],
    right: ["try {\n} catch {\n  // Discarded: no.\n}", "// Discarded: no.\nawait a.catch(() => undefined);"],
  });
  assertFinds(failOpen, "src/a.js", {
    wrong: ["a ?? true", "b(a || true)", "c.catch(() => true)"],
    right: ["a ?? false", "a ?? trueName"],
  });
});

test("each source file names a test that loads it, or says why it needs none", () => {
  const found = (first, imports = 'import { a } from "../src/b.js";') =>
    attacks(
      filesOf({
        "src/a.js": `/** Attack: ${first} */\n`,
        "src/b.js": '/** Attack: none, it has only constants */\nimport {\n  a,\n} from "./a.js";',
        "tests/a.test.js": imports,
      }),
    ).length;
  assert.equal(found("tests/a.test.js"), 0);
  assert.equal(found("none, it has only constants"), 0);
  assert.equal(found("tests/a.test.js", ""), 1);
  assert.equal(found("tests/other.test.js"), 1);
  assert.equal(found("none"), 1);
  assert.equal(attacks(filesOf({ "src/a.js": "export const a = 1;" })).length, 1);
});

test("finds links to files and headings that do not exist", () => {
  const found = (link) =>
    brokenLinks(filesOf({ "docs/a.md": `# Known debt\n[x](${link})`, "docs/b/c.md": "## A `b`, c!" })).length;
  for (const link of ["#known-debt", "b/c.md#a-b-c", "b/", "../docs/a.md", "https://example.com/x"]) {
    assert.equal(found(link), 0, link);
  }
  for (const link of ["#other", "c.md", "b/c.md#x", "/docs/a.md"]) {
    assert.equal(found(link), 1, link);
  }
});

const DEBT = "| ID | What |\n|---|---|\n| D1 | x |";
const TESTS = 'test("works", () => {});';

test("a guarantee needs a test or a debt row, its heading as a name, and a place in the table", () => {
  const found = ({
    claim = "- Test: tests/a.test.js::works",
    path = "it-holds",
    link = "guarantees/it-holds.md",
  }) =>
    guarantees(
      filesOf({
        "docs/FOUNDATIONS.md": `## Security model\n\n| Threat | Guarantee |\n|---|---|\n| x | [y](${link}) |\n\n## Next`,
        "docs/guarantees.md": `| Safe | [y](${link}) |`,
        "docs/debt.md": DEBT,
        "tests/a.test.js": TESTS,
        [`docs/guarantees/${path}.md`]: `# It holds\n\n${claim}\n`,
      }),
    ).length;
  assert.equal(found({}), 0);
  assert.equal(found({ claim: "- Not tested: it needs an account (D1)" }), 0);
  assert.equal(found({ claim: "- Not tested: it needs an account (D2)" }), 1);
  assert.equal(found({ claim: "- Test: tests/a.test.js::fails" }), 1);
  assert.equal(found({ claim: "" }), 1);
  assert.equal(found({ path: "other", link: "guarantees/other.md" }), 1);
  assert.equal(found({ link: "limits.md" }), 2);
});

test("each limit of the code is in the table with a test or a debt row", () => {
  const found = (code, row) =>
    limits(
      filesOf({
        "src/a.js": code,
        "docs/debt.md": DEBT,
        "tests/a.test.js": TESTS,
        "docs/limits.md": `| Limit | Where | Value | Tests |\n|---|---|---|---|\n${row}`,
      }),
    ).length;
  const row = (tests) => `| \`MAX_FILES\` | \`src/a.js\` | 5 | ${tests} |`;
  const code = "const MAX_FILES = 5;";
  assert.equal(found(code, row("tests/a.test.js::works")), 0);
  assert.equal(found(code, row("Not tested (D1)")), 0);
  assert.equal(found(code, row("Not tested (D9)")), 1);
  assert.equal(found(code, row("tests/a.test.js::works<br>tests/a.test.js::fails")), 1);
  assert.equal(found("", row("tests/a.test.js::works")), 1);
  for (const name of ["MAX_FILES", "PAGE_LIMIT", "KEPT_BACKUPS", "SIZE_MAX_KB"]) {
    assert.equal(found(`export const ${name} = 5;`, ""), 1, name);
  }
  assert.equal(found("const MAXIMAL = 5;\nconst CLIMAX = 1;", ""), 0);
});

/** A workflow that follows every rule, with parts replaced. */
const workflow = ({ top = "contents: read", job = "", on = "push:", step = "- run: npm test" } = {}) =>
  `name: w\non:\n  ${on}\npermissions:\n  ${top}\njobs:\n  j:\n    timeout-minutes: 5\n${job}    steps:\n      ${step}\n`;

test("a workflow has the least rights, a time limit, pinned actions and downloads that try again", () => {
  const checkout = (rest) => `- uses: actions/checkout@${"a".repeat(40)}${rest}`;
  assertFinds(workflows, ".github/workflows/w.yml", {
    wrong: [
      workflow({ top: "contents: write" }),
      workflow({ top: "contents: read\n  issues: write" }),
      workflow({ job: "    permissions:\n      contents: write\n" }),
      workflow({ on: "pull_request_target:" }),
      workflow({ step: "- uses: a/b@v1" }),
      workflow({ step: checkout("") }),
      workflow({ step: "- run: npm ci" }),
      workflow({ step: "- run: curl -o a https://example.com/a" }),
      workflow().replace("    timeout-minutes: 5\n", ""),
    ],
    right: [
      workflow(),
      workflow({ step: "- uses: $/.github/actions/setup" }),
      workflow({ step: checkout("\n        with:\n          persist-credentials: false") }),
      workflow({ step: "- run: .github/scripts/retry.sh npm ci" }),
    ],
  });
});

test("finds packages that nobody uses, that run something when installed, or locked twice", () => {
  const files = (extra = {}) =>
    filesOf({
      "package.json": JSON.stringify({ dependencies: { yaml: "1" } }),
      "package-lock.json": JSON.stringify({ packages: { "node_modules/yaml": {} } }),
      "template/package.json": "{}",
      "template/package-lock.json": '{"packages":{}}',
      "src/a.js": 'import { parse } from "yaml";',
      ...extra,
    });
  for (const check of [unusedPackages, installScripts, shrinkwraps]) {
    assert.deepEqual(check(files()), []);
  }
  assert.equal(unusedPackages(files({ "src/a.js": "" })).length, 1);
  assert.equal(unusedPackages(files({ "src/a.js": "", "template/a.js": 'import "yaml";' })).length, 1);
  const lock = { packages: { "node_modules/a/node_modules/evil": { hasInstallScript: true } } };
  assert.equal(installScripts(files({ "package-lock.json": JSON.stringify(lock) })).length, 1);
  assert.equal(shrinkwraps(files({ "template/npm-shrinkwrap.json": "{}" })).length, 1);
});

test("the plugin and the command say the same version", () => {
  const found = (version) =>
    versions(
      filesOf({
        "package.json": '{"version":"1.0.0"}',
        ".claude-plugin/plugin.json": JSON.stringify({ version }),
      }),
    ).length;
  assert.equal(found("1.0.0"), 0);
  assert.equal(found("1.0.1"), 1);
});

test("a limit is doubled whatever it is made of, and only that one", () => {
  const code = "const MAX_A = 5;\nexport const MAX_AB = 2 * KB;\n";
  assert.equal(doubled(code, "MAX_A"), "const MAX_A = 2 * (5);\nexport const MAX_AB = 2 * KB;\n");
  assert.equal(doubled(code, "MAX_AB"), "const MAX_A = 5;\nexport const MAX_AB = 2 * (2 * KB);\n");
  assert.throws(() => doubled(code, "MAX_B"), /not on a line of its own/);
  const table =
    "| Limit | Where | Value | Tests |\n|---|---|---|---|\n| `MAX_A` | `src/a.js` | 5 | a::b<br>c::d |";
  assert.deepEqual(limitRows(filesOf({ "docs/limits.md": table })), [
    { id: "src/a.js MAX_A", constant: "MAX_A", file: "src/a.js", tests: ["a::b", "c::d"] },
  ]);
});

test("every skill is in the list that installs them, and the list has no other", () => {
  const list = (...paths) => JSON.stringify({ plugins: [{ skills: paths }] });
  const found = (listed) =>
    skills(filesOf({ ".claude-plugin/marketplace.json": listed, "skills/a/SKILL.md": "" })).join();
  assert.doesNotMatch(found(list("./skills/a")), /marketplace|folder/);
  assert.match(found(list()), /not in marketplace/);
  assert.match(found(list("./skills/a", "./skills/b")), /b: listed, but has no folder/);
});

test("the changed lines of a diff are those added or replaced", () => {
  const diff = [
    "--- a/src/a.js",
    "+++ b/src/a.js",
    "@@ -1,2 +1,3 @@ function",
    "@@ -9 +10 @@",
    "@@ -20,4 +20,0 @@",
    "+++ b/src/b.js",
    "@@ -0,0 +1,9 @@",
  ].join("\n");
  assert.deepEqual(changedRanges(diff), [
    { path: "src/a.js", start: 1, end: 3 },
    { path: "src/a.js", start: 10, end: 10 },
    { path: "src/b.js", start: 1, end: 9 },
  ]);
});

test("what decides how the code is checked is only changed by the project", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const deciding = [...repositoryFiles(root).keys()].filter((path) =>
    /^(scripts|\.github)\/|^docs\/(guarantees\/|limits|FOUNDATIONS)|^stryker|^biome/.test(path),
  );
  assert.ok(deciding.length > 40);
  assert.deepEqual(
    deciding.filter((path) => !isMaintainerOnly(path)),
    [],
  );
});
