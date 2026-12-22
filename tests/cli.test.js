import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { run } from "../src/process.js";
import { FIXTURE } from "./support/site.js";

const CLI = fileURLToPath(new URL("../bin/webmia.js", import.meta.url));
let folder;

before(async () => {
  folder = await mkdtemp(join(tmpdir(), "webmia-cli-"));
});
after(() => rm(folder, { recursive: true }));

/** Runs the real command and returns its exit code and envelope. */
async function webmia(args, cwd = folder) {
  try {
    const { stdout } = await run(process.execPath, [CLI, ...args], { cwd });
    return { exit: 0, envelope: JSON.parse(stdout) };
  } catch (cause) {
    const exit = Number(cause.message.match(/exited with (\d)/)?.[1]);
    return { exit, envelope: JSON.parse(cause.data.stdout) };
  }
}

test("every answer is one envelope with the same keys", async () => {
  for (const args of [["help"], ["validate"], ["nonsense"], ["init"], ["build", "--what"], ["toString"]]) {
    const { envelope } = await webmia(args);
    assert.deepEqual(Object.keys(envelope), ["ok", "summary", "data", "warnings", "next"], args.join(" "));
  }
});

test("bad input exits with 2", async () => {
  for (const args of [["nonsense"], ["deploy"], ["init", "x"], ["validate", "extra"], ["validate"]]) {
    assert.equal((await webmia(args)).exit, 2, args.join(" "));
  }
});

test("a missing program exits with 3", async () => {
  await assert.rejects(run("webmia-no-such-program", []), { exit: 3 });
  assert.deepEqual(
    process.getActiveResourcesInfo().filter((name) => name === "Timeout"),
    [],
  );
});

test("a program that takes too long is stopped with everything it started", async () => {
  const child =
    "require('node:child_process').spawn('sleep', ['30'], { stdio: 'inherit' }); setTimeout(() => {}, 30000)";
  const start = Date.now();
  await assert.rejects(run(process.execPath, ["-e", child], { timeout: 500 }), /was stopped/);
  assert.ok(Date.now() - start < 5_000);
});

test("cancelling WebmIA also stops the program it started", async () => {
  const beats = join(folder, "beats");
  const size = async () => (await readFile(beats, "utf8").catch(() => "")).length;
  const program = 'setInterval(() => require("fs").appendFileSync(process.argv[1], "x"), 20)';
  const code = `const [, module, program, beats] = process.argv;
    const { run } = await import(module);
    await run(process.execPath, ["-e", program, beats]);`;
  const module = new URL("../src/process.js", import.meta.url).href;
  const args = ["--input-type=module", "-e", code, module, program, beats];
  const parent = spawn(process.execPath, args);
  while ((await size()) === 0) await setTimeout(20);
  parent.kill("SIGINT");
  assert.deepEqual(await once(parent, "exit"), [null, "SIGINT"]);
  await setTimeout(100);
  const last = await size();
  await setTimeout(200);
  assert.equal(await size(), last);
});

test("init creates every page, and never writes into a folder with content", async () => {
  const created = await webmia(["init", "site", "--answers", FIXTURE]);
  assert.equal(created.exit, 0);
  const files = await readdir(join(folder, "site"), { recursive: true });
  for (const path of [".gitignore", "site.yaml", "package-lock.json", "src/pages/privacy/index.astro"]) {
    assert.ok(files.includes(path), path);
  }
  assert.ok(!files.some((path) => path.includes("page-templates") || path.startsWith("node_modules")));

  const full = join(folder, "full");
  await mkdir(full);
  await writeFile(join(full, "mine.txt"), "mine");
  assert.equal((await webmia(["init", "full", "--answers", FIXTURE])).exit, 2);
  assert.deepEqual(await readdir(full), ["mine.txt"]);
});

test("a site without its dependencies exits with 3, and cannot be verified or published unbuilt", async () => {
  await webmia(["init", "bare", "--answers", FIXTURE]);
  const site = join(folder, "bare");
  assert.equal((await webmia(["build"], site)).exit, 3);
  assert.equal((await webmia(["verify"], site)).exit, 2);
  assert.equal((await webmia(["deploy", "publish", "--yes"], site)).exit, 2);
});

test("the published package brings the template's lockfile and gitignore", async () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const { stdout } = await run("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: root });
  const paths = JSON.parse(stdout)[0].files.map((file) => file.path);
  for (const path of ["template/package-lock.json", "template/gitignore", "LICENSE", "NOTICE"]) {
    assert.ok(paths.includes(path), path);
  }
  assert.ok(!paths.some((path) => /node_modules|\.webmia|\/dist\//.test(path)));
});
