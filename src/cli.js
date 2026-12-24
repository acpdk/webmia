/** Attack: tests/fuzz/cli.test.js */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildSite } from "./build.js";
import { deployCheck, deployRollback, deployUpload, deployVerify } from "./deploy/index.js";
import { drawReport } from "./draw.js";
import { badInput, EXIT, failure, success, WebmiaError } from "./envelope.js";
import { initSite } from "./init.js";
import { legalReport, legalWarnings } from "./legal/index.js";
import { packSite } from "./pack/index.js";
import { loadSite } from "./site-file.js";
import { verifySite } from "./verify/index.js";

const flag = { type: "boolean", default: false };
const text = { type: "string" };

const COMMANDS = {
  draw: { usage: "draw", options: {}, run: drawReport },
  init: {
    usage: "init <folder> --answers <site.yaml>",
    options: { answers: text },
    positionals: 1,
    run: init,
  },
  validate: { usage: "validate", options: {}, run: validate },
  legal: { usage: "legal", options: {}, run: async (directory) => legalReport(await loadSite(directory)) },
  build: { usage: "build [--preview]", options: { preview: flag }, run: build },
  verify: {
    usage: "verify [--browser [--page <path>]]",
    options: { browser: flag, page: text },
    run: verify,
  },
  pack: { usage: "pack <platform|all>", options: {}, positionals: 1, run: packSite },
  "deploy check": { usage: "deploy check", options: {}, run: deployCheck },
  "deploy preview": {
    usage: "deploy preview [--adopt] [--yes]",
    options: { adopt: flag, yes: flag },
    run: (directory, options) => deployUpload(directory, { ...options, preview: true }),
  },
  "deploy publish": {
    usage: "deploy publish [--adopt] [--yes]",
    options: { adopt: flag, yes: flag },
    run: (directory, options) => deployUpload(directory, { ...options, preview: false }),
  },
  "deploy verify": {
    usage: "deploy verify [--preview] [--url <address>]",
    options: { preview: flag, url: text },
    run: deployVerify,
  },
  "deploy rollback": {
    usage: "deploy rollback [--preview] [--to <version>] [--yes]",
    options: { preview: flag, to: text, yes: flag },
    run: deployRollback,
  },
};

async function init(_directory, { answers }, [folder]) {
  if (!answers) {
    throw badInput("--answers is missing", { next: [`webmia ${COMMANDS.init.usage}`] });
  }
  const site = await initSite(resolve(folder), answers);
  return {
    summary: `Created ${site.pages.length} page(s) in ${folder}`,
    data: { folder, pages: site.pages.map((page) => page.path) },
    warnings: legalWarnings(site),
    next: [
      `cd ${JSON.stringify(folder)} && npm ci`,
      "Replace every [[PENDING: …]] text",
      "webmia build --preview",
    ],
  };
}

async function validate(directory) {
  const site = await loadSite(directory);
  return {
    summary: "site.yaml is valid",
    data: { pages: site.pages.length, target: site.deploy.target },
    warnings: legalWarnings(site),
  };
}

async function build(directory, options) {
  const data = await buildSite(directory, options);
  return { summary: `Built ${data.files} files for ${data.mode}`, data, next: ["webmia verify --browser"] };
}

async function verify(directory, options) {
  if (options.page && !options.browser) {
    throw badInput("--page goes with --browser");
  }
  const { report, decided, warnings, isByHand } = await verifySite(directory, options);
  const errors = report.problems.filter((problem) => problem.level === "error");
  if (errors.length > 0) {
    throw new WebmiaError(`${errors.length} problem(s) must be fixed`, { data: report });
  }
  const publish = isByHand
    ? "webmia pack all"
    : `webmia deploy ${report.mode === "preview" ? "preview" : "publish"}`;
  const rest = report.not_opened > 0 ? `; the other ${report.not_opened} were not looked at` : "";
  return {
    summary: `${report.pages} page(s) passed the ${options.browser ? "file and browser" : "file"} checks${rest}`,
    data: { ...report, decisions: decided },
    warnings,
    next: [options.browser && !options.page ? publish : "webmia verify --browser"],
  };
}

const version = () => JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;

function help() {
  const commands = Object.values(COMMANDS).map((command) => `webmia ${command.usage}`);
  return {
    summary: `WebmIA ${version()}. Run every command but draw and init in the site's folder.`,
    data: { commands },
  };
}

function readCommand(argv) {
  const name = argv[0] === "deploy" ? argv.slice(0, 2).join(" ") : argv[0];
  if (!Object.hasOwn(COMMANDS, name)) {
    throw badInput(`Unknown command: ${name}`, { next: ["webmia help"] });
  }
  const command = COMMANDS[name];
  const args = argv.slice(name.split(" ").length);
  if (args.includes("--help")) {
    return { command: { run: () => ({ summary: `webmia ${command.usage}` }) } };
  }
  const wanted = command.positionals ?? 0;
  try {
    const { values, positionals } = parseArgs({ args, options: command.options, allowPositionals: true });
    if (positionals.length === wanted) {
      return { command, values, positionals };
    }
  } catch (cause) {
    throw badInput(cause.message, { cause, next: [`webmia ${command.usage}`] });
  }
  throw badInput(`${name} takes ${wanted} argument(s)`, { next: [`webmia ${command.usage}`] });
}

async function execute(argv) {
  if (["help", "--help", "-h", "--version", undefined].includes(argv[0])) {
    return help();
  }
  const { command, values, positionals } = readCommand(argv);
  return command.run(process.cwd(), values, positionals);
}

/** Runs one command, prints one JSON envelope and returns the exit code. */
export async function main(argv, output) {
  let envelope;
  let exit = EXIT.ok;
  try {
    envelope = success(await execute(argv));
  } catch (cause) {
    const error = cause instanceof WebmiaError ? cause : new WebmiaError(`Unexpected: ${cause.stack}`);
    envelope = failure(error);
    exit = error.exit;
  }
  output.write(`${JSON.stringify(envelope, null, 2)}\n`);
  return exit;
}
