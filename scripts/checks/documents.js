import { posix } from "node:path";
import { matching, tableRows } from "./files.js";

const DEBT = "docs/debt.md";
const FOUNDATIONS = "docs/FOUNDATIONS.md";
const INDEX = "docs/guarantees.md";
const GUARANTEES = /^docs\/guarantees\/[^/]+\.md$/;
const LIMITS = "docs/limits.md";
/** A constant with one of these words in its name is a limit of what WebmIA takes. */
const LIMIT = /^(?:export )?const ((?:[A-Z]+_)*(?:MAX|LIMIT|KEPT)(?:_[A-Z]+)*) = /gm;

/** The heading as GitHub writes it in an address. */
const slug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .replaceAll(" ", "-");

const headingsOf = (text) => [...text.matchAll(/^#{1,6} (.+)$/gm)].map(([, heading]) => slug(heading));

/** Links to a file, or to a heading of one, that does not exist. */
export function brokenLinks(files) {
  const folders = new Set([...files.keys()].flatMap((path) => parents(path)));
  return matching(files, /\.md$/).flatMap(([path, text]) =>
    [...text.matchAll(/\]\((?!https?:|mailto:)([^)#\s]*)(?:#([^)\s]+))?\)/g)]
      .filter(([, target, heading]) => {
        const found = target === "" ? path : posix.join(posix.dirname(path), target).replace(/\/$/, "");
        const isThere = files.has(found) || folders.has(found);
        return !isThere || (heading && !headingsOf(files.get(found) ?? "").includes(heading));
      })
      .map(([link]) => `${path}: ${link.slice(1)} leads nowhere`),
  );
}

function parents(path) {
  const folder = posix.dirname(path);
  return folder === "." ? [] : [folder, ...parents(folder)];
}

const isTest = (files, name) => {
  const [path, title] = name.split("::");
  return Boolean(title) && (files.get(path) ?? "").includes(`test("${title}"`);
};

const isDebt = (files, text) => {
  const id = text.match(/\((?:\[)?(D\d+)/)?.[1];
  return id !== undefined && files.get(DEBT).includes(`\n| ${id} |`);
};

/**
 * Each guarantee is a file named after its heading, with tests that exist or a debt row that says why
 * there is none, and is in the table of all of them. Each threat of the security model links to one.
 */
export function guarantees(files) {
  const foundations = files.get(FOUNDATIONS);
  const threats = foundations.split("## Security model\n")[1].split("\n## ")[0];
  return [
    ...tableRows(threats)
      .filter((row) => !row.at(-1).includes("](guarantees/"))
      .map(([threat]) => `${FOUNDATIONS}: "${threat}" links to no guarantee`),
    ...matching(files, GUARANTEES).flatMap(([path, text]) => {
      const heading = text.match(/^# (.+)$/m)?.[1] ?? "";
      const claims = [...text.matchAll(/^- (Test|Not tested): (.+)$/gm)];
      return [
        ...(posix.basename(path, ".md") === slug(heading) ? [] : ["is not named after its heading"]),
        ...(files.get(INDEX).includes(`](guarantees/${posix.basename(path)})`)
          ? []
          : [`is not linked from ${INDEX}`]),
        ...(claims.length > 0 ? [] : ["has no test"]),
        ...claims
          .filter(([, kind, value]) => !(kind === "Test" ? isTest(files, value) : isDebt(files, value)))
          .map(([, , value]) => `names something that does not exist: ${value}`),
      ].map((problem) => `${path} ${problem}`);
    }),
  ];
}

/** The rows of the table of limits, with the constant, its file and the tests that go over it. */
export const limitRows = (files) =>
  tableRows(files.get(LIMITS)).map(([name, path, , tests]) => {
    const [constant, file] = [name, path].map((cell) => cell.replaceAll("`", ""));
    return {
      id: `${file} ${constant}`,
      constant,
      file,
      tests: tests.split("<br>").map((test) => test.trim()),
    };
  });

/** Every limit in the code is listed with the tests that go over it, or with the debt row that says why not. */
export function limits(files) {
  const rows = limitRows(files);
  const inCode = matching(files, /^src\/.*\.js$/).flatMap(([path, text]) =>
    [...text.matchAll(LIMIT)].map(([, name]) => `${path} ${name}`),
  );
  const listed = new Set(rows.map(({ id }) => id));
  return [
    ...inCode.filter((id) => !listed.has(id)).map((id) => `${LIMITS} does not list ${id}`),
    ...[...listed].filter((id) => !inCode.includes(id)).map((id) => `${LIMITS}: ${id} does not exist`),
    ...rows.flatMap(({ id, tests }) =>
      tests
        .filter((test) => !isTest(files, test) && !isDebt(files, test))
        .map((test) => `${LIMITS}: ${id} names something that does not exist: ${test}`),
    ),
  ];
}
