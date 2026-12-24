import { posix } from "node:path";
import { matching, numbered } from "./files.js";

const CODE = /^(src|bin|scripts|tests|\.github\/scripts)\/.*\.m?js$/;
const SOURCE = /^src\/.*\.js$/;
const TEST = /\.test\.m?js$/;
/** Comments that a tool reads, each with the reason after a colon, and the reason of a discarded error. */
const ALLOWED = /^\s*\/\/ (?:Discarded: \S|biome-ignore \S+: \S|Stryker (?:disable|restore) .+)/;
const ATTACK = /^\/\*\* Attack: (?:none, (.+)|(\S+)) \*\/\n/;
/** An error that nobody reads: a `catch` without a name, or one that answers with a fixed value. */
const DISCARDS = /\bcatch \{\s*$|\.catch\(\(\) =>/;
/** What is missing or fails counted as a yes. */
const FAIL_OPEN = /(?:\?\?|\|\|) true\b|\.catch\(\(\) => true\)/;

/** Only documentation, and the lines that say why. */
export const plainComments = (files) =>
  matching(files, CODE).flatMap(([path, text]) =>
    numbered(text)
      .filter(([, line]) => /^\s*\/\/|[;{,)] \/\/ /.test(line) && !ALLOWED.test(line))
      .map(([number]) => `${path}:${number}: use /** */ for documentation, or a better name`),
  );

/** An error dropped without its reason, on the line before or after. */
export const silentErrors = (files) =>
  matching(files, CODE)
    .filter(([path]) => !path.startsWith("tests/") && !TEST.test(path))
    .flatMap(([path, text]) => {
      const lines = text.split("\n");
      return numbered(text)
        .filter(([, line]) => DISCARDS.test(line))
        .filter(
          ([number]) => ![lines[number - 2], lines[number]].some((line) => /\/\/ Discarded: /.test(line)),
        )
        .map(([number]) => `${path}:${number}: add // Discarded: and why this error does not matter`);
    });

export const failOpen = (files) =>
  matching(files, CODE)
    .filter(([path]) => !path.startsWith("tests/") && !path.startsWith("scripts/checks/"))
    .flatMap(([path, text]) =>
      numbered(text)
        .filter(([, line]) => FAIL_OPEN.test(line))
        .map(([number]) => `${path}:${number}: what is missing counts as true`),
    );

const importsOf = (files, path) =>
  [
    ...(files.get(path) ?? "").matchAll(
      /^(?:import|export|\}) .*?from "(\.[^"]+)";$|^import "(\.[^"]+)";$/gm,
    ),
  ].map(([, from, bare]) => posix.join(posix.dirname(path), from ?? bare));

/** Every module that a file loads, directly or through others. */
function reachedFrom(files, start) {
  const reached = new Set();
  const queue = [start];
  for (let path = queue.shift(); path; path = queue.shift()) {
    if (!reached.has(path)) {
      reached.add(path);
      queue.push(...importsOf(files, path));
    }
  }
  return reached;
}

/** Each source file starts with the test that attacks it, or with why no outside input reaches it. */
export const attacks = (files) =>
  matching(files, SOURCE).flatMap(([path, text]) => {
    const [, reason, test] = text.match(ATTACK) ?? [];
    if (reason) return [];
    if (!test) return [`${path}: its first line must be /** Attack: <test> */ or /** Attack: none, <why> */`];
    if (!TEST.test(test) || !files.has(test)) return [`${path}: ${test} does not exist`];
    return reachedFrom(files, test).has(path) ? [] : [`${path}: ${test} never loads it`];
  });
