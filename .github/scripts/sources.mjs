/**
 * Keeps every npm package that a lock file of `main` has ever named, as the original `.tgz`, in the
 * releases `sources-<year>[-<n>]`, so that any commit of `main` still builds if npm withdraws a version.
 * Each file is checked against the SHA-512 of its lock file before it is uploaded and again when it is
 * brought back. It only downloads: no package's code runs here. See docs/dependencies.md.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const LOCKS = ["package-lock.json", "template/package-lock.json"];
/** GitHub refuses more assets than this in one release. */
export const ASSETS_PER_RELEASE = 1000;
const TRIES = 4;
const WAIT_MS = 5_000;
const TIMEOUT_MS = 120_000;

/** The libraries under the LGPL are not handed on: that would mean offering their sources too. */
const isKept = ({ license }) => !/GPL/.test(license ?? "");

/** The name of a package's file. GitHub rewrites `@`, `/` and `+` in the names of assets. */
export const assetName = (name, version) =>
  `${name.replace("@", "_").replace("/", "__")}-${version.replaceAll("+", "_")}.tgz`;

/** The packages of the lock files that are kept, once each, as `{ asset, url, integrity }`. */
export function packagesOf(locks) {
  const entries = locks.flatMap((lock) => Object.entries(JSON.parse(lock).packages));
  return [
    ...new Map(
      entries
        .filter(([path, entry]) => path !== "" && !entry.link && isKept(entry))
        .map(([path, { name, version, resolved, integrity }]) => {
          const asset = assetName(name ?? path.split("node_modules/").at(-1), version);
          return [asset, { asset, url: resolved, integrity }];
        }),
    ).values(),
  ];
}

/** Whether `content` is what the lock file asks for. */
export const isWanted = (content, integrity) =>
  `sha512-${createHash("sha512").update(content).digest("base64")}` === integrity;

/** The release to open after `tag`: `sources-<year>`, then `sources-<year>-2`, `sources-<year>-3`... */
export function nextTag(year, tag) {
  const number = tag && Number(tag.split("-")[2] ?? 1);
  return number ? `sources-${year}-${number + 1}` : `sources-${year}`;
}

/** The newest release of `year`, or undefined. */
const newest = (releases, year) =>
  [...releases.keys()]
    .filter((tag) => tag.split("-")[1] === String(year))
    .sort((one, other) => one.localeCompare(other, "en", { numeric: true }))
    .at(-1);

/**
 * Uploads each of `packages` that no release holds. `releases` maps each tag to the names of its files;
 * `host` has `download(url)`, `create(tag)` and `upload(tag, asset, content)`. Returns how many it uploaded.
 */
export async function archive({ packages, releases, year, host }) {
  const held = new Set([...releases.values()].flat());
  const missing = packages.filter(({ asset }) => !held.has(asset));
  let tag = newest(releases, year);
  let count = tag ? releases.get(tag).length : 0;
  for (const { asset, url, integrity } of missing) {
    const content = await host.download(url);
    if (!isWanted(content, integrity)) throw new Error(`${asset} is not what the lock file names`);
    if (!tag || count >= ASSETS_PER_RELEASE) {
      tag = nextTag(year, tag);
      await host.create(tag);
      count = 0;
    }
    await host.upload(tag, asset, content);
    count++;
  }
  return missing.length;
}

/** Downloads each of `packages` from the releases into `folder`. `host` has `download(tag, asset)`. */
export async function restore({ packages, releases, folder, host }) {
  const tags = new Map([...releases].flatMap(([tag, assets]) => assets.map((asset) => [asset, tag])));
  await mkdir(folder, { recursive: true });
  for (const { asset, integrity } of packages) {
    if (!tags.has(asset)) throw new Error(`No release holds ${asset}`);
    const content = await host.download(tags.get(asset), asset);
    if (!isWanted(content, integrity)) throw new Error(`${asset} is not what the lock file names`);
    await writeFile(join(folder, asset), content);
  }
  return packages.length;
}

/** The content at `url`, asked for up to four times. */
export async function download(url, { wait = WAIT_MS } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt === TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, wait * attempt));
    }
  }
}

const program = (name, args) => execFileSync(name, args, { encoding: "utf8", maxBuffer: 2 ** 28 });

/** Every version of the lock files in the history of HEAD. */
function lockHistory() {
  const commits = program("git", ["rev-list", "HEAD", "--", ...LOCKS])
    .trim()
    .split("\n");
  return commits.flatMap((commit) => {
    const there = program("git", ["ls-tree", "-r", "--name-only", commit, "--", ...LOCKS]).trim();
    return there
      .split("\n")
      .filter(Boolean)
      .map((path) => program("git", ["show", `${commit}:${path}`]));
  });
}

/** Each release with sources and the names of its files. */
function sourceReleases(repository) {
  const list = (path, jq) =>
    program("gh", ["api", "--paginate", `repos/${repository}/${path}per_page=100`, "--jq", jq])
      .trim()
      .split("\n")
      .filter(Boolean);
  const found = list(
    "releases?",
    '.[] | select(.tag_name | startswith("sources-")) | "\\(.id) \\(.tag_name)"',
  );
  return new Map(
    found
      .map((line) => line.split(" "))
      .map(([id, tag]) => [
        tag,
        list(`releases/${id}/assets?`, '.[] | select(.state == "uploaded") | .name'),
      ]),
  );
}

async function archiveHistory(repository) {
  const work = await mkdtemp(join(tmpdir(), "sources-"));
  try {
    const packages = packagesOf(lockHistory());
    const host = {
      download,
      create: (tag) =>
        program("gh", [
          ...["release", "create", tag, "--repo", repository, "--prerelease", "--latest=false"],
          ...["--title", `${tag}: npm packages, not a WebmIA release`],
          "--notes",
          "The npm packages that WebmIA's lock files name, unmodified and each under its own license, kept so that any commit of main still builds if npm withdraws a version. See docs/dependencies.md.",
        ]),
      upload: async (tag, asset, content) => {
        const path = join(work, asset);
        await writeFile(path, content);
        program("gh", ["release", "upload", tag, path, "--repo", repository, "--clobber"]);
        await rm(path);
      },
    };
    const releases = sourceReleases(repository);
    const uploaded = await archive({ packages, releases, year: new Date().getUTCFullYear(), host });
    return `${packages.length} packages named, ${uploaded} uploaded`;
  } finally {
    await rm(work, { recursive: true });
  }
}

async function restoreCurrent(repository, folder) {
  const packages = packagesOf(await Promise.all(LOCKS.map((path) => readFile(path, "utf8"))));
  const host = {
    download: (tag, asset) => download(`https://github.com/${repository}/releases/download/${tag}/${asset}`),
  };
  const restored = await restore({ packages, releases: sourceReleases(repository), folder, host });
  return `${restored} packages in ${folder}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, folder] = process.argv.slice(2);
  const repository = process.env.GITHUB_REPOSITORY ?? "acpdk/webmia";
  if (command !== "archive" && !(command === "restore" && folder)) {
    throw new Error("Usage: sources.mjs archive | restore <folder>");
  }
  const done = command === "archive" ? archiveHistory(repository) : restoreCurrent(repository, folder);
  process.stdout.write(`${await done}\n`);
}
