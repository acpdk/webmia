/** Attack: tests/limits.test.js */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { badInput, WebmiaError } from "./envelope.js";
import { isSafeRelativePath } from "./paths.js";

const MAX_FILES = 5_000;

export const sha256 = (content) => createHash("sha256").update(content).digest("hex");

/** Lists the built files with their size and hash. Links are refused: they could publish outside files. */
export async function listDist(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true }).catch((cause) => {
    throw badInput("There is no build in dist/", { cause, next: ["webmia build"] });
  });
  const found = entries.filter((entry) => !entry.isDirectory());
  if (found.length > MAX_FILES) {
    throw new WebmiaError(`dist/ has ${found.length} files; the limit is ${MAX_FILES}`);
  }
  const files = [];
  for (const entry of found) {
    const absolute = join(entry.parentPath, entry.name);
    const path = relative(directory, absolute).split(sep).join("/");
    if (!entry.isFile() || !isSafeRelativePath(path)) {
      throw new WebmiaError(`dist/${path} is not a regular file with a plain name`);
    }
    const content = await readFile(absolute);
    files.push({ path, size: content.length, sha256: sha256(content) });
  }
  return files.sort((left, right) => (left.path < right.path ? -1 : 1));
}

export const distHash = (files) => sha256(files.map((file) => `${file.sha256} ${file.path}\n`).join(""));
