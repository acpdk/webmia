import { matching, numbered } from "./files.js";

const MAX_DOCUMENT_LINES = 800;
const MAX_CODE_LINES = 500;
/**
 * Characters nobody sees, or that show the text in another order than the computer reads it
 * (CVE-2021-42574). Only tabs and the end of a line are allowed.
 */
const HIDDEN = /[[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]--[\t\r]]|\r(?!$)/v;
const CONFLICT = /^(?:<{7} |={7}$|>{7} )/;

/** Hidden characters, in the text or in the name of a file. */
export function hiddenCharacters(files) {
  const code = (text) =>
    `U+${text.match(HIDDEN)[0].codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`;
  return [...files].flatMap(([path, text]) => [
    ...(HIDDEN.test(path) ? [`${JSON.stringify(path)}: ${code(path)} in the name`] : []),
    ...numbered(text ?? "")
      .filter(([, line]) => HIDDEN.test(line))
      .map(([number, line]) => `${path}:${number}: ${code(line)}; in code, write it as an escape`),
  ]);
}

/** Lines that git writes for a conflict nobody solved. */
export const conflictMarkers = (files) =>
  matching(files, /./).flatMap(([path, text]) =>
    numbered(text)
      .filter(([, line]) => CONFLICT.test(line))
      .map(([number]) => `${path}:${number}: a conflict marker`),
  );

/** Files nobody could read in one go. */
export const longFiles = (files) =>
  [
    [/\.m?js$/, MAX_CODE_LINES],
    [/\.md$/, MAX_DOCUMENT_LINES],
  ].flatMap(([pattern, limit]) =>
    matching(files, pattern)
      .map(([path, text]) => [path, text.split("\n").length])
      .filter(([, lines]) => lines > limit)
      .map(([path, lines]) => `${path} has ${lines} lines; the limit is ${limit}`),
  );
