import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import fc from "fast-check";
import { liveProblems } from "../../src/verify/live.js";
import { attack, hostileText } from "../support/fuzz.js";

const SITE = { pages: [{ path: "/", title: "Home", index: true }] };

let answer;
let origin;
const server = createServer((_request, response) => {
  if (answer.cut) {
    response.socket.end(answer.body);
    return;
  }
  response.writeHead(answer.status, answer.headers);
  response.end(answer.body);
});

before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const headerText = fc.string({ unit: "grapheme-ascii" });
const answers = fc.record({
  status: fc.oneof(fc.constantFrom(200, 204, 301, 304, 404, 500), fc.integer({ min: 200, max: 999 })),
  headers: fc.dictionary(
    fc.constantFrom("location", "x-robots-tag", "content-type", "content-encoding", "x-frame-options"),
    fc.oneof(headerText, fc.constantFrom("gzip", "noindex", "/", "https://[", "DENY")),
  ),
  body: fc.oneof(hostileText, fc.constant("<title>Home</title>"), fc.constant("HTTP/1.1 200 OK\r\n\r\n")),
  cut: fc.boolean(),
});

test("whatever a server answers becomes problems, never a crash or a pass", () =>
  attack(
    answers,
    async (value) => {
      answer = value;
      const problems = await liveProblems(SITE, { origin, preview: false });
      assert.ok(problems.length > 0);
      assert.ok(problems.every(({ rule, detail }) => rule.startsWith("live-") && typeof detail === "string"));
    },
    { share: 0.5 },
  ));
