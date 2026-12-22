import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { distHash, listDist } from "./dist.js";
import { badInput, missingTool } from "./envelope.js";
import { headersFile } from "./headers.js";
import { run } from "./process.js";
import { loadSite } from "./site-file.js";

export const STATE_DIRECTORY = ".webmia";
const BUILD_FILE = join(STATE_DIRECTORY, "build.json");

const exists = (path) =>
  stat(path).then(
    () => true,
    () => false,
  );

export async function writeState(directory, name, value) {
  await mkdir(join(directory, STATE_DIRECTORY), { recursive: true });
  await writeFile(join(directory, STATE_DIRECTORY, name), `${JSON.stringify(value, null, 2)}\n`);
}

export async function buildSite(directory, { preview = false } = {}) {
  const site = await loadSite(directory);
  if (!(await exists(join(directory, "node_modules", "astro")))) {
    throw missingTool("The site's dependencies are not installed", ["npm ci"]);
  }
  await run("npm", ["run", "build"], {
    cwd: directory,
    env: { WEBMIA_PREVIEW: preview ? "1" : "", ASTRO_TELEMETRY_DISABLED: "1" },
  });
  const dist = join(directory, "dist");
  const headers = headersFile(site.deploy.target);
  await writeFile(join(dist, headers.path), headers.content);
  const files = await listDist(dist);
  const build = {
    mode: preview ? "preview" : "production",
    target: site.deploy.target,
    hash: distHash(files),
  };
  await writeState(directory, "build.json", build);
  return { ...build, files: files.length, bytes: files.reduce((total, file) => total + file.size, 0) };
}

/** The last build, only if dist/ and the deploy target are still the ones it left. */
export async function currentBuild(directory, site) {
  const text = await readFile(join(directory, BUILD_FILE), "utf8").catch((cause) => {
    throw badInput("The site has not been built", { cause, next: ["webmia build"] });
  });
  const build = JSON.parse(text);
  const files = await listDist(join(directory, "dist"));
  if (distHash(files) !== build.hash || build.target !== site.deploy.target) {
    throw badInput("dist/ or the deploy target changed after the last build", { next: ["webmia build"] });
  }
  return { ...build, files };
}
