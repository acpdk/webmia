import { matching } from "./files.js";

const FOLDERS = ["", "template/"];
/** Packages with a script that npm would run when installing. CI and the instructions never let it. */
const WITH_INSTALL_SCRIPT = new Map([
  ["cpu-features", "optional speed-up of ssh2"],
  ["ssh2", "builds an optional speed-up"],
  ["fsevents", "macOS only, to watch files in development"],
]);
/** Used without an import: by a script of package.json, by another package or by the type check. */
const NAMED_ELSEWHERE = new Set([
  "@biomejs/biome",
  "@stryker-mutator/core",
  "typescript",
  "@types/node",
  "@astrojs/check",
]);

const namesIn = (lock) =>
  Object.entries(lock.packages)
    .filter(([, { hasInstallScript }]) => hasInstallScript)
    .map(([path]) => path.split("node_modules/").at(-1));

/** npm would install from this file instead of the lock file that the other checks read. */
export const shrinkwraps = (files) =>
  FOLDERS.map((folder) => `${folder}npm-shrinkwrap.json`)
    .filter((path) => files.has(path))
    .map((path) => `${path} must not exist`);

/** A new package that runs code when it is installed needs a reviewed change to the list. */
export const installScripts = (files) =>
  FOLDERS.flatMap((folder) => {
    const path = `${folder}package-lock.json`;
    return namesIn(JSON.parse(files.get(path)))
      .filter((name) => !WITH_INSTALL_SCRIPT.has(name))
      .map((name) => `${path}: ${name} runs a script when it is installed`);
  });

/** Direct dependencies that nothing names. */
export const unusedPackages = (files) =>
  FOLDERS.flatMap((folder) => {
    const { dependencies = {}, devDependencies = {} } = JSON.parse(files.get(`${folder}package.json`));
    const sources = matching(files, /\.(?:m?js|ts|astro|json)$/)
      .filter(
        ([path]) => path.startsWith("template/") === (folder !== "") && !/package(-lock)?\.json$/.test(path),
      )
      .map(([, text]) => text)
      .join("\n");
    return Object.keys({ ...dependencies, ...devDependencies })
      .filter((name) => !NAMED_ELSEWHERE.has(name) && !new RegExp(`["']${name}["'/]`).test(sources))
      .map((name) => `${folder}package.json: nothing uses ${name}`);
  });

/** The plugin says the same version as the command. */
export function versions(files) {
  const [command, plugin] = ["package.json", ".claude-plugin/plugin.json"].map(
    (path) => JSON.parse(files.get(path)).version,
  );
  return command === plugin ? [] : [`.claude-plugin/plugin.json says ${plugin} and package.json ${command}`];
}
