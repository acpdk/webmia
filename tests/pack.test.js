import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { headersFile, SECURITY_HEADERS } from "../src/headers.js";
import { packSite } from "../src/pack/index.js";
import { PLATFORMS } from "../src/pack/platforms.js";
import { zip } from "../src/pack/zip.js";

const NOW = new Date(2026, 11, 23, 9, 30, 10);

const HOST = "www.example.com";

test("every platform but GitHub Pages is told to send every security header and to cache assets", () => {
  for (const [name, { config }] of Object.entries(PLATFORMS).filter(([key]) => key !== "github-pages")) {
    const text = Object.values(config(HOST)).join("").replaceAll('\\"', '"');
    for (const [header, value] of Object.entries(SECURITY_HEADERS)) {
      assert.ok(text.includes(header) && text.includes(value), `${name} ${header}`);
    }
    assert.match(text, /max-age=31536000, immutable|365\.00:00:00/, name);
  }
});

test("a server that would guess how long a page is good is told to ask again", () => {
  assert.match(PLATFORMS.apache.config(HOST)[".htaccess"], /set Cache-Control "no-cache"/);
  assert.match(PLATFORMS.nginx.config(HOST)["nginx.conf"], /Cache-Control "no-cache"/);
  assert.match(PLATFORMS.iis.config(HOST)["web.config"], /DisableCache/);
});

test("the settings in JSON can be read", () => {
  for (const name of ["vercel", "firebase", "azure"]) {
    for (const text of Object.values(PLATFORMS[name].config(HOST))) {
      assert.equal(typeof JSON.parse(text), "object", name);
    }
  }
});

test("on GitHub Pages each page carries the policy, and the domain is only named when it is their own", () => {
  const { config, page } = PLATFORMS["github-pages"];
  const html = page('<head><meta charset="utf-8"><script src="/a.js"></script></head>');
  assert.match(
    html,
    /<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="[^"]+"><script/,
  );
  assert.ok(html.includes("script-src 'self'") && !html.includes("frame-ancestors"));
  assert.throws(() => page("<head><title>x</title></head>"), /security policy/);
  assert.deepEqual(config(HOST), { ".nojekyll": "", CNAME: "www.example.com\n" });
  assert.deepEqual(config("someone.github.io"), { ".nojekyll": "" });
});

test("a .zip opens elsewhere with the same files", async () => {
  const folder = await mkdtemp(join(tmpdir(), "webmia-zip-"));
  const files = [
    { path: "index.html", content: Buffer.from("<h1>Olá</h1>".repeat(500)) },
    { path: "docs/año 日本.txt", content: Buffer.from([0, 1, 255]) },
    { path: ".nojekyll", content: Buffer.alloc(0) },
  ];
  const file = join(folder, "a.zip");
  await writeFile(file, zip(files, NOW));
  const code = `import json, sys, zipfile
z = zipfile.ZipFile(sys.argv[1])
assert z.testzip() is None
assert all(i.date_time == (2026, 12, 23, 9, 30, 10) for i in z.infolist())
print(json.dumps({n: z.read(n).hex() for n in z.namelist()}))`;
  const { stdout, stderr } = spawnSync("python3", ["-I", "-c", code, file], { encoding: "utf8" });
  assert.equal(stderr, "");
  const expected = Object.fromEntries(files.map(({ path, content }) => [path, content.toString("hex")]));
  assert.deepEqual(JSON.parse(stdout), expected);
  assert.deepEqual(await readFile(file), zip(files, NOW));
  await rm(folder, { recursive: true });
});

test("a site uploaded by hand has no headers file of its own, and an unknown platform is refused", async () => {
  assert.equal(headersFile("files"), undefined);
  await assert.rejects(packSite(".", {}, ["geocities"]), { exit: 2 });
});
