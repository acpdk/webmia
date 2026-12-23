/** Attack: none, it reads only what this command wrote on the same computer */
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { distHash, listDist, sha256 } from "./dist.js";
import { badInput, missingTool } from "./envelope.js";
import { headersFile } from "./headers.js";
import { CLOUDFLARE_ACCESS, run } from "./process.js";
import { loadSite, SITE_FILE } from "./site-file.js";

export const STATE_DIRECTORY = ".webmia";
const BUILD_FILE = "build.json";

const exists = (path) =>
  stat(path).then(
    () => true,
    () => false,
  );

export async function writeState(directory, name, value) {
  await mkdir(join(directory, STATE_DIRECTORY), { recursive: true });
  await writeFile(join(directory, STATE_DIRECTORY, name), `${JSON.stringify(value, null, 2)}\n`);
}

const siteFileHash = async (directory) => sha256(await readFile(join(directory, SITE_FILE)));

export async function buildSite(directory, { preview = false } = {}) {
  const site = await loadSite(directory);
  const siteFile = await siteFileHash(directory);
  if (!(await exists(join(directory, "node_modules", "astro")))) {
    throw missingTool("The site's dependencies are not installed", ["npm ci"]);
  }
  await run("npm", ["run", "build"], {
    cwd: directory,
    env: { WEBMIA_PREVIEW: preview ? "1" : "", ASTRO_TELEMETRY_DISABLED: "1" },
    without: CLOUDFLARE_ACCESS,
  });
  const dist = join(directory, "dist");
  const headers = headersFile(site.deploy.target);
  if (headers) {
    await writeFile(join(dist, headers.path), headers.content);
  }
  const files = await listDist(dist);
  const build = {
    mode: preview ? "preview" : "production",
    hash: distHash(files),
    site_file: siteFile,
  };
  await writeState(directory, BUILD_FILE, build);
  return { ...build, files: files.length, bytes: files.reduce((total, file) => total + file.size, 0) };
}

/** Reads a record of .webmia/; undefined when it is missing or damaged. */
export async function readState(directory, name) {
  try {
    return JSON.parse(await readFile(join(directory, STATE_DIRECTORY, name), "utf8"));
  } catch {
    // Discarded: without a readable record, the callers ask to build or verify again.
    return undefined;
  }
}

/** The last build, only if dist/ and site.yaml have not changed since. */
export async function currentBuild(directory) {
  const build = await readState(directory, BUILD_FILE);
  if (!build) {
    throw badInput("The site has not been built", { next: ["webmia build"] });
  }
  const files = await listDist(join(directory, "dist"));
  if (distHash(files) !== build.hash || (await siteFileHash(directory)) !== build.site_file) {
    throw badInput("dist/ or site.yaml changed after the last build", { next: ["webmia build"] });
  }
  return { ...build, files };
}
