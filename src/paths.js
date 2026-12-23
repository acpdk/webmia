/** Attack: tests/fuzz/site-file.test.js */
import { posix } from "node:path";

/** True for a plain relative path that cannot leave the folder it is joined to. */
export function isSafeRelativePath(path) {
  return (
    typeof path === "string" &&
    path !== "" &&
    !path.includes("\\") &&
    !hasControlCharacter(path) &&
    !path.startsWith("/") &&
    !/^[a-z]:/i.test(path) &&
    path.split("/").every((part) => part !== "" && part !== "." && part !== "..")
  );
}

const hasControlCharacter = (text) =>
  [...text].some((character) => character < " " || character === "\u007f");

/** True when `inner` is `outer` or sits below it. Both are POSIX paths. */
export function isInside(inner, outer) {
  const relative = posix.relative(posix.normalize(outer), posix.normalize(inner));
  return relative === "" || !(relative === ".." || relative.startsWith("../") || posix.isAbsolute(relative));
}
