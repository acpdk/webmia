/** Attack: none, it packs a build that already passed its checks */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { badInput } from "../envelope.js";
import { headersFile } from "../headers.js";
import { legalWarnings } from "../legal/index.js";
import { loadSite } from "../site-file.js";
import { requireVerified } from "../verify/index.js";
import { PLATFORMS } from "./platforms.js";
import { zip } from "./zip.js";

const RELEASE = "release";
const names = Object.keys(PLATFORMS);

/** The files of the package: the verified pages, and the settings in the way this platform reads them. */
async function contentsFor({ folder = "", config, page }, { site, build, dist }) {
  const { path: builtHeaders } = headersFile(site.deploy.target) ?? {};
  const pages = build.files.filter(({ path }) => path !== builtHeaders);
  const files = await Promise.all(
    pages.map(async ({ path }) => {
      const content = await readFile(join(dist, path));
      const isChanged = page && path.endsWith(".html");
      return {
        path: join(folder, path),
        content: isChanged ? Buffer.from(page(content.toString("utf8"))) : content,
      };
    }),
  );
  const { host } = new URL(site.site.url);
  if (host.includes(":")) {
    throw badInput("site.url has a port, and a package is for a public site");
  }
  const added = Object.entries(config(host)).map(([path, text]) => ({ path, content: Buffer.from(text) }));
  return [...files, ...added];
}

/** Leaves what the tool of a platform keeps between uploads, such as .git or .vercel. */
async function emptyFolder(folder) {
  await mkdir(folder, { recursive: true });
  for (const name of await readdir(folder)) {
    if (!name.startsWith(".") || name === ".well-known") {
      await rm(join(folder, name), { recursive: true });
    }
  }
}

async function writePackage(directory, name, files) {
  const folder = join(directory, RELEASE, name);
  await emptyFolder(folder);
  for (const { path, content } of files) {
    await mkdir(dirname(join(folder, path)), { recursive: true });
    await writeFile(join(folder, path), content);
  }
  await writeFile(`${folder}.zip`, zip(files, new Date()));
}

/** Leaves the verified site ready to be uploaded by hand, as a folder and a .zip for each platform. */
export async function packSite(directory, _options, [platform]) {
  const chosen = platform === "all" ? names : [platform];
  if (!chosen.every((name) => Object.hasOwn(PLATFORMS, name))) {
    throw badInput(`Unknown platform: ${platform}`, { next: [`webmia pack ${names.join("|")}|all`] });
  }
  const site = await loadSite(directory);
  const build = await requireVerified(directory, "production");
  const packages = [];
  for (const name of chosen) {
    const files = await contentsFor(PLATFORMS[name], { site, build, dist: join(directory, "dist") });
    await writePackage(directory, name, files);
    const { upload } = PLATFORMS[name];
    packages.push({ platform: name, folder: `${RELEASE}/${name}`, zip: `${RELEASE}/${name}.zip`, upload });
  }
  return {
    summary: `Ready to upload: ${chosen.join(", ")}`,
    data: { packages },
    warnings: legalWarnings(site),
    next: ["Upload one of the packages, then: webmia deploy verify"],
  };
}
