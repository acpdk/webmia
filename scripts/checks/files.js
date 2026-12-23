import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Every file of the repository, new ones included, by path; `null` instead of the text for raw data. */
export function repositoryFiles(root) {
  const git = ["ls-files", "-z", "--cached", "--others", "--exclude-standard"];
  const paths = execFileSync("git", git, { cwd: root, encoding: "utf8" }).split("\0");
  return new Map(
    [...new Set(paths)]
      .filter((path) => path !== "" && lstatSync(join(root, path), { throwIfNoEntry: false })?.isFile())
      .sort()
      .map((path) => [path, textOf(readFileSync(join(root, path)))]),
  );
}

const textOf = (content) => (content.includes(0) ? null : content.toString("utf8"));

/** The text files whose path matches, as `[path, text]`. */
export const matching = (files, pattern) =>
  [...files].filter(([path, text]) => text !== null && pattern.test(path));

/** The lines of a text, counted from 1. */
export const numbered = (text) => text.split("\n").map((line, index) => [index + 1, line]);

/** The rows of the first table under a heading, or of the first one, as lists of cells. */
export function tableRows(text) {
  return (text.match(/^\|.*\|$/gm) ?? [])
    .map((row) =>
      row
        .slice(1, -1)
        .split(/(?<!\\)\|/)
        .map((cell) => cell.trim()),
    )
    .filter(([first]) => !/^:?-+:?$/.test(first))
    .slice(1);
}
