import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { listDist } from "../src/dist.js";
import { WebmiaError } from "../src/envelope.js";
import { zip } from "../src/pack/zip.js";
import { run } from "../src/process.js";
import { parseSite } from "../src/site-file.js";
import { liveProblems } from "../src/verify/live.js";
import { siteSource } from "./support/site.js";

let base;
before(async () => {
  base = await mkdtemp(join(tmpdir(), "webmia-limits-"));
});
after(() => rm(base, { recursive: true }));

test("a build has up to 5,000 files", async () => {
  await mkdir(join(base, "dist", "folder"), { recursive: true });
  const add = (from, to) =>
    Promise.all(
      Array.from({ length: to - from }, (_, index) =>
        writeFile(join(base, "dist", `${from + index}.txt`), ""),
      ),
    );
  await add(0, 5_000);
  assert.equal((await listDist(join(base, "dist"))).length, 5_000);
  await add(5_000, 5_001);
  await assert.rejects(listDist(join(base, "dist")), /has 5001 files; the limit is 5000/);
});

test("of what a program prints, the last million characters are kept", async () => {
  const print = (length) =>
    run(process.execPath, ["-e", `process.stdout.write("x".repeat(${length}) + "end")`]);
  assert.equal((await print(1_000)).stdout.length, 1_003);
  const { stdout } = await print(10_000_000);
  assert.equal(stdout.length, 1_000_000);
  assert.ok(stdout.endsWith("end"));
});

test("a .zip has up to 65,534 files", () => {
  const files = (length) => Array(length).fill({ path: "a", content: Buffer.alloc(0) });
  assert.ok(zip(files(65_534), new Date(2026, 0)).length > 0);
  assert.throws(() => zip(files(65_535), new Date(2026, 0)), WebmiaError);
});

test("a live page is read up to 5 MB, and one without end is left", async () => {
  let size;
  const server = createServer((_request, response) => {
    const chunk = Buffer.alloc(100_000, " ");
    let sent = 0;
    const send = () => {
      while (sent < size && !response.destroyed) {
        sent += chunk.length;
        if (!response.write(chunk)) return response.once("drain", send);
      }
      return response.end();
    };
    send();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const site = { pages: [{ path: "/", title: "Home", index: true }] };
  const found = async (bytes) => {
    size = bytes;
    const origin = `http://127.0.0.1:${server.address().port}`;
    return (await liveProblems(site, { origin, preview: false })).map(({ detail }) => detail).join();
  };
  try {
    assert.doesNotMatch(await found(5_000_000), /too large/);
    assert.match(await found(5_100_000), /too large/);
    assert.match(await found(Number.POSITIVE_INFINITY), /too large/);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

/** Each text and list of site.yaml with a limit, and how to give it a length. */
const SITE_LIMITS = [
  ["site.title", 60, (data, text) => (data.site.title = text)],
  ["site.description", 200, (data, text) => (data.site.description = text)],
  ["site.name", 54, (data, text) => (data.site.name = text)],
  ["site.owner.name", 120, (data, text) => (data.site.owner.name = text)],
  ["site.owner.phone", 40, (data, text) => (data.site.owner.phone = text)],
  ["strategy.audience", 500, (data, text) => (data.strategy.audience = text)],
  ["strategy.primary_action.label", 40, (data, text) => (data.strategy.primary_action.label = text)],
  ["pages.0.title", 70, (data, text) => (data.pages[0].title = text)],
  ["pages.0.menu", 30, (data, text) => (data.pages[0].menu = text)],
  ["pages.0.description", 170, (data, text) => (data.pages[0].description = text)],
  ["pages.0.purpose", 500, (data, text) => (data.pages[0].purpose = text)],
  ["design.idea", 500, (data, text) => (data.design.idea = text)],
  ["design.avoid", 20, (data, text) => (data.design.avoid = [...text])],
  ["facts", 500, (data, text) => (data.facts = [...text])],
  [
    "pages",
    200,
    (data, text) => {
      const more = [...text].slice(data.pages.length);
      data.pages.push(...more.map((_, index) => ({ ...data.pages[1], path: `/page-${index}/` })));
    },
  ],
];

for (const [field, limit, set] of SITE_LIMITS) {
  test(`site.yaml takes ${field} up to ${limit}`, async () => {
    const siteWith = async (length) => parseSite(await siteSource((data) => set(data, "x".repeat(length))));
    await siteWith(limit);
    for (const length of [limit + 1, limit * 10]) {
      await assert.rejects(siteWith(length), ({ data }) =>
        data.problems.some((found) => found.startsWith(field)),
      );
    }
  });
}
