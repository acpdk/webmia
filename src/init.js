/** Attack: tests/fuzz/cli.test.js */
import { cp, mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { badInput } from "./envelope.js";
import { parseSite, SITE_FILE } from "./site-file.js";

const TEMPLATE = fileURLToPath(new URL("../template", import.meta.url));
const NOT_COPIED = new Set(["node_modules", "dist", ".astro", "page-templates", ".npmignore", SITE_FILE]);

function templateFor(path, legal) {
  if (path === "/") return "home";
  if (path === legal.privacy_page) return "privacy";
  if (path === legal.notice_page) return "notice";
  return "page";
}

async function assertEmpty(directory) {
  const entries = await readdir(directory).catch((cause) => {
    if (cause.code === "ENOENT") return [];
    throw badInput(`${directory} cannot be used as a folder`, { cause });
  });
  if (entries.length > 0) {
    throw badInput(`${directory} is not empty; nothing was written`, {
      next: ["Choose a new folder for the site."],
    });
  }
}

async function writePage(directory, page, legal) {
  const source = await readFile(
    join(TEMPLATE, "page-templates", `${templateFor(page.path, legal)}.astro`),
    "utf8",
  );
  const file = join(directory, "src", "pages", page.path, "index.astro");
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, source.replaceAll("__PAGE_PATH__", page.path));
}

/**
 * Creates a site from the template and a filled-in site file. Never writes into a folder with content.
 * npm leaves .gitignore out of packages, so the template keeps it under another name.
 */
export async function initSite(directory, answersFile) {
  const answers = await readFile(answersFile, "utf8").catch((cause) => {
    throw badInput(`${answersFile} cannot be read`, { cause });
  });
  const site = parseSite(answers, answersFile);
  await assertEmpty(directory);
  await cp(TEMPLATE, directory, {
    recursive: true,
    filter: (source) => !NOT_COPIED.has(source.slice(TEMPLATE.length + 1)),
  });
  await rename(join(directory, "gitignore"), join(directory, ".gitignore"));
  await writeFile(join(directory, SITE_FILE), answers);
  for (const page of site.pages) {
    await writePage(directory, page, site.legal);
  }
  return site;
}
