import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WRANGLER } from "../src/deploy/cloudflare.js";

const ROOT = new URL("..", import.meta.url);
const FOLDERS = ["", "template/"];
const REGISTRY = "https://registry.npmjs.org";
const REQUEST_TIMEOUT = 60_000;
const PARALLEL_REQUESTS = 8;
const DAY = 24 * 60 * 60 * 1000;
const MIN_AGE_DAYS = 7;
const MAX_BEHIND_DAYS = 30;

const PERMISSIVE = [
  "0BSD",
  "Apache-2.0",
  "BlueOak-1.0.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "CC0-1.0",
  "ISC",
  "MIT",
  "MPL-2.0",
  "Unlicense",
];
/**
 * Licenses accepted for one package only. The package.json of `ssh2` and those under it use the old
 * `licenses` list, which npm leaves out of the lock file. `sharp`, Astro's image tool, loads libvips as a
 * separate library, which no site contains. `caniuse-lite` is data that only the mutants load.
 */
const LICENSE_EXCEPTIONS = [
  { name: /^(ssh2|cpu-features|buildcheck)$/, license: "missing", means: "MIT" },
  { name: /^@img\/sharp-/, license: "LGPL-3.0-or-later", means: "LGPL-3.0-or-later" },
  { name: /^caniuse-lite$/, license: "CC-BY-4.0", means: "CC-BY-4.0" },
];
/** Versions held back on purpose; the reasons are in docs/dependencies.md. */
const HELD = new Set(["typescript", "@types/node"]);

/** The packages of a lock file, as `{ name, version, license }`. */
export function lockedPackages(lock) {
  return Object.entries(lock.packages)
    .filter(([path, entry]) => path !== "" && !entry.link)
    .map(([path, { name, version, license, resolved, integrity }]) => ({
      name: name ?? path.split("node_modules/").at(-1),
      version,
      license: license ?? "missing",
      resolved,
      integrity,
    }));
}

function isAccepted(name, license) {
  return (
    PERMISSIVE.includes(license) ||
    LICENSE_EXCEPTIONS.some((exception) => exception.name.test(name) && exception.license === license)
  );
}

/** Whether the project accepts the license of a package: every part of an AND, one part of an OR. */
export function hasAcceptedLicense({ name, license }) {
  return license
    .replace(/[()]/g, "")
    .split(" AND ")
    .every((part) => part.split(" OR ").some((option) => isAccepted(name, option)));
}

/** Why a package would not come from the npm registry with a known hash, or null. */
export const sourceProblem = ({ name, resolved, integrity }) =>
  resolved?.startsWith(`${REGISTRY}/${name}/-/`) && integrity?.startsWith("sha512-")
    ? null
    : `${name} does not come from the npm registry with its hash: ${resolved}`;

/** The packages of `current` whose exact version and content are not in `base`. */
export function addedPackages(current, base) {
  const identity = ({ name, version, integrity }) => `${name}@${version} ${integrity}`;
  const known = new Set(base.map(identity));
  return [...new Map(current.map((entry) => [identity(entry), entry]))]
    .filter(([id]) => !known.has(id))
    .map(([, entry]) => entry);
}

/** Why a version is too new to be trusted, or null. `published` maps each version to its date. */
export function ageProblem({ name, version }, published, now) {
  const date = Date.parse(published[version]);
  if (Number.isNaN(date)) {
    return `${name}@${version} is not in the npm registry`;
  }
  return now - date < MIN_AGE_DAYS * DAY
    ? `${name}@${version} was published less than ${MIN_AGE_DAYS} days ago`
    : null;
}

const isNewer = (one, other) => one.localeCompare(other, "en", { numeric: true }) > 0;

/** Why a package has been behind a newer stable version for too long, or null. */
export function behindProblem({ name, version }, { latest, published }, now) {
  /** The first release that passed this one, or a package with a release each week would never be late. */
  const [passed] = Object.entries(published)
    .filter(([other]) => /^\d+\.\d+\.\d+$/.test(other) && isNewer(other, version) && !isNewer(other, latest))
    .map(([, date]) => Date.parse(date))
    .sort((one, other) => one - other);
  return passed !== undefined && now - passed > MAX_BEHIND_DAYS * DAY
    ? `${name} ${version} has been behind for more than ${MAX_BEHIND_DAYS} days; the latest is ${latest}`
    : null;
}

async function release(name) {
  const response = await fetch(`${REGISTRY}/${encodeURIComponent(name)}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });
  if (!response.ok) {
    throw new Error(`The npm registry answered ${response.status} for ${name}`);
  }
  const { time, "dist-tags": tags } = await response.json();
  return { published: time, latest: tags.latest };
}

async function problemsOf(packages, problemOf) {
  const queue = [...packages];
  const problems = [];
  const worker = async () => {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      problems.push(problemOf(entry, await release(entry.name), Date.now()));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, worker));
  return problems.filter(Boolean).sort();
}

const readJson = async (path) => JSON.parse(await readFile(new URL(path, ROOT), "utf8"));

async function currentPackages() {
  const locks = await Promise.all(FOLDERS.map((folder) => readJson(`${folder}package-lock.json`)));
  return locks.flatMap(lockedPackages);
}

/** The packages locked at a commit; a lock file that did not exist there adds none. */
function packagesAt(commit) {
  const git = (...args) =>
    execFileSync("git", args, { cwd: fileURLToPath(ROOT), encoding: "utf8", maxBuffer: 2 ** 26 });
  const paths = git("ls-tree", "-r", "--name-only", commit).split("\n");
  return FOLDERS.map((folder) => `${folder}package-lock.json`)
    .filter((path) => paths.includes(path))
    .flatMap((path) => lockedPackages(JSON.parse(git("show", `${commit}:${path}`))));
}

const [WRANGLER_NAME, WRANGLER_VERSION] = WRANGLER.split("@");
/** In no lock file: npx downloads it when someone publishes. */
const DOWNLOADED_TO_PUBLISH = { name: WRANGLER_NAME, version: WRANGLER_VERSION };

async function directPackages() {
  const manifests = await Promise.all(FOLDERS.map((folder) => readJson(`${folder}package.json`)));
  return Object.entries(
    Object.assign(
      {},
      ...manifests.flatMap(({ dependencies, devDependencies }) => [dependencies, devDependencies]),
      {
        [WRANGLER_NAME]: WRANGLER_VERSION,
      },
    ),
  )
    .filter(([name]) => !HELD.has(name))
    .map(([name, version]) => ({ name, version }));
}

const CHECKS = {
  locked: async () => {
    const packages = await currentPackages();
    return [
      ...packages.map(sourceProblem).filter(Boolean),
      ...packages
        .filter((entry) => !hasAcceptedLicense(entry))
        .map(({ name, license }) => `${name} has a license that is not accepted: ${license}`),
    ];
  },
  age: async (base) => {
    if (!base) throw new Error("Usage: npm run age -- <commit to compare with>");
    const added = addedPackages(await currentPackages(), packagesAt(base));
    added.push(DOWNLOADED_TO_PUBLISH);
    return problemsOf(added, (entry, { published }, now) => ageProblem(entry, published, now));
  },
  outdated: async () => problemsOf(await directPackages(), behindProblem),
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [name, argument] = process.argv.slice(2);
  if (!Object.hasOwn(CHECKS, name ?? "")) {
    throw new Error(`Usage: check-dependencies.js ${Object.keys(CHECKS).join(" | ")}`);
  }
  const problems = await CHECKS[name](argument);
  process.stdout.write(problems.map((problem) => `${problem}\n`).join("") || `No problems: ${name}.\n`);
  process.exitCode = problems.length > 0 ? 1 : 0;
}
