import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const MAX_SKILL_LINES = 500;
const MAX_CODE_LINES = 500;
const DESCRIPTION = { min: 300, max: 700 };
const SECTIONS = ["When to use", "Inputs", "Decision points", "Workflow", "Review gate", "Gotchas"];

const read = (path) => readFile(join(ROOT, path), "utf8");
const exists = (path) => stat(join(ROOT, path)).then(Boolean, () => false);

async function listFiles(folder, pattern) {
  const entries = await readdir(join(ROOT, folder), { recursive: true });
  return entries
    .filter((path) => pattern.test(path) && !path.includes("node_modules"))
    .map((path) => join(folder, path));
}

export function skillProblems(name, source) {
  const [, header, body] = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
  if (!header) {
    return ["has no frontmatter"];
  }
  const data = parse(header);
  const size = String(data.description ?? "").trim().length;
  return [
    ...(Object.keys(data).sort().join() === "description,name"
      ? []
      : ["frontmatter needs only name and description"]),
    ...(data.name === name ? [] : ["name is not the folder's name"]),
    ...(size >= DESCRIPTION.min && size <= DESCRIPTION.max ? [] : [`description has ${size} characters`]),
    ...(/Not for /.test(data.description) ? [] : ["description does not say what it is not for"]),
    ...(source.split("\n").length <= MAX_SKILL_LINES ? [] : [`has more than ${MAX_SKILL_LINES} lines`]),
    ...SECTIONS.filter((section) => !body.includes(`\n## ${section}\n`)).map(
      (section) => `has no "${section}"`,
    ),
  ];
}

async function checkSkills() {
  const names = await readdir(join(ROOT, "skills"));
  const plugin = JSON.parse(await read(".claude-plugin/marketplace.json")).plugins[0];
  const listed = plugin.skills.map((path) => path.split("/").at(-1));
  const problems = [
    ...names.filter((name) => !listed.includes(name)).map((name) => `${name}: not in marketplace.json`),
    ...listed.filter((name) => !names.includes(name)).map((name) => `${name}: listed, but has no folder`),
  ];
  for (const name of names) {
    const source = await read(`skills/${name}/SKILL.md`).catch(() => "");
    problems.push(...skillProblems(name, source).map((problem) => `skills/${name}: ${problem}`));
  }
  return problems;
}

async function checkLinks() {
  const files = [
    ...(await listFiles("skills", /\.md$/)),
    ...(await listFiles("docs", /\.md$/)),
    "README.md",
    "CONTRIBUTING.md",
  ];
  const problems = [];
  for (const file of files) {
    for (const [, target] of (await read(file)).matchAll(/\]\((?!https?:|mailto:|#)([^)#\s]+)/g)) {
      if (!(await exists(join(dirname(file), target)))) {
        problems.push(`${file}: links to ${target}, which does not exist`);
      }
    }
  }
  return problems;
}

/** Every guarantee names a test that exists, or a debt row that explains why it has none. */
async function checkGuarantees() {
  const debt = await read("docs/debt.md");
  const problems = [];
  for (const section of (await read("docs/guarantees.md")).split(/^## /m).slice(1)) {
    const title = section.split("\n")[0];
    const lines = [...section.matchAll(/^- (Test|Not tested): (.+)$/gm)];
    if (lines.length === 0) {
      problems.push(`guarantee "${title}" has no test`);
    }
    for (const [, kind, value] of lines) {
      const [file, name] = value.split("::");
      const known =
        kind === "Test"
          ? (await read(file).catch(() => "")).includes(`test("${name}"`)
          : debt.includes(`| ${value.match(/\((D\d+)\)$/)?.[1]} |`);
      if (!known) {
        problems.push(`guarantee "${title}" names something that does not exist: ${value}`);
      }
    }
  }
  return problems;
}

/** npm would install from this file instead of the lock file that the other checks read. */
async function checkShrinkwrap() {
  const paths = ["npm-shrinkwrap.json", "template/npm-shrinkwrap.json"];
  const found = await Promise.all(paths.map(exists));
  return paths.filter((_path, index) => found[index]).map((path) => `${path} must not exist`);
}

async function checkSizes() {
  const files = (
    await Promise.all(["bin", "src", "scripts", "tests"].map((folder) => listFiles(folder, /\.js$/)))
  ).flat();
  const problems = [];
  for (const file of files) {
    const lines = (await read(file)).split("\n").length;
    if (lines > MAX_CODE_LINES) {
      problems.push(`${file} has ${lines} lines; the limit is ${MAX_CODE_LINES}`);
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const checks = [checkSkills, checkLinks, checkGuarantees, checkShrinkwrap, checkSizes];
  const problems = (await Promise.all(checks.map((check) => check()))).flat();
  process.stdout.write(
    problems.map((problem) => `${problem}\n`).join("") || "The repository is consistent.\n",
  );
  process.exitCode = problems.length > 0 ? 1 : 0;
}
