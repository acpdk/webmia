import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { limitRows } from "./checks/documents.js";
import { repositoryFiles } from "./checks/files.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PACKAGES = ["node_modules", "template/node_modules"];
const TIMEOUT = 5 * 60 * 1000;

/** The code with twice the limit, or an error if the constant is not written on one line. */
export function doubled(code, constant) {
  const line = new RegExp(`^((?:export )?const ${constant} = )(.+);$`, "m");
  if (!line.test(code)) throw new Error(`${constant} is not on a line of its own`);
  return code.replace(line, "$12 * ($2);");
}

/** What the first test of `tests` that fails in `folder` prints, or undefined. One that takes too long fails. */
async function failureOf(folder, tests) {
  for (const test of tests) {
    const [path, title] = test.split("::");
    const pattern = `^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`;
    const child = spawn(process.execPath, ["--test", `--test-name-pattern=${pattern}`, path], {
      cwd: folder,
      stdio: ["ignore", "pipe", "pipe"],
      timeout: TIMEOUT,
    });
    let output = "";
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding("utf8").on("data", (chunk) => {
        output += chunk;
      });
    }
    const code = await new Promise((resolve, reject) => child.on("error", reject).on("close", resolve));
    if (code !== 0) return output || "nothing: it took too long";
  }
  return undefined;
}

/** Why the tests of a limit prove nothing, or undefined: they fail as they are, or pass with twice the limit. */
async function problemOf({ id, constant, file, tests }, paths) {
  const folder = await mkdtemp(join(tmpdir(), "webmia-limits-"));
  try {
    for (const path of paths) await cp(join(ROOT, path), join(folder, path));
    for (const path of PACKAGES) await symlink(join(ROOT, path), join(folder, path));
    const failure = await failureOf(folder, tests);
    if (failure) return `${id}: its tests fail without touching it\n${failure}`;
    const target = join(folder, file);
    await writeFile(target, doubled(await readFile(target, "utf8"), constant));
    return (await failureOf(folder, tests)) ? undefined : `${id}: no test notices twice the limit`;
  } finally {
    await rm(folder, { recursive: true });
  }
}

async function run() {
  const files = repositoryFiles(ROOT);
  const rows = limitRows(files).filter(({ tests }) => tests.every((test) => test.includes("::")));
  const queue = [...rows];
  const problems = [];
  const worker = async () => {
    for (let row = queue.shift(); row; row = queue.shift()) {
      problems.push(await problemOf(row, [...files.keys()]));
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));
  const found = problems.filter(Boolean).sort();
  process.stdout.write(found.map((problem) => `${problem}\n`).join(""));
  process.stdout.write(`${rows.length} limits doubled, ${found.length} unnoticed.\n`);
  process.exitCode = found.length > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await run();
