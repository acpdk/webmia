import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { matchesGlob } from "node:path";
import { fileURLToPath } from "node:url";
import { Stryker } from "@stryker-mutator/core";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
/** A change that no test notices: nobody runs the line, or they run it and still pass. */
const UNNOTICED = new Set(["Survived", "NoCoverage"]);

/** The added and changed lines of a diff without context, as `{ path, start, end }`. */
export function changedRanges(diff) {
  const ranges = [];
  let path;
  for (const line of diff.split("\n")) {
    path = line.match(/^\+\+\+ b\/(.+)$/)?.[1] ?? path;
    const [, start, count = "1"] = line.match(/^@@ \S+ \+(\d+)(?:,(\d+))? @@/) ?? [];
    if (start && count !== "0") {
      ranges.push({ path, start: Number(start), end: Number(start) + Number(count) - 1 });
    }
  }
  return ranges;
}

async function run(base) {
  const { mutate } = JSON.parse(await readFile(new URL("../stryker.config.json", import.meta.url), "utf8"));
  const diff = execFileSync("git", ["diff", "--unified=0", "--no-ext-diff", base, "--", "src"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  const ranges = changedRanges(diff).filter(({ path }) => mutate.some((glob) => matchesGlob(path, glob)));
  if (ranges.length === 0) {
    process.stdout.write("No changed line has mutants.\n");
    return;
  }
  const wanted = ranges.map(({ path, start, end }) => `${path}:${start}-${end}`);
  const results = await new Stryker({ mutate: wanted }).runMutationTest();
  const unnoticed = results.filter(({ status }) => UNNOTICED.has(status));
  process.stdout.write(`${results.length} mutants in the changed lines, ${unnoticed.length} unnoticed.\n`);
  process.exitCode = unnoticed.length > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [base] = process.argv.slice(2);
  if (!base) throw new Error("Usage: npm run mutants:changed -- <commit to compare with>");
  await run(base);
}
