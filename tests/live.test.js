import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { SECURITY_HEADERS } from "../src/headers.js";
import { liveProblems } from "../src/verify/live.js";

const ORIGIN = "https://www.example.com";
const SITE = { pages: [{ path: "/", title: "Home", index: true }] };

afterEach(() => mock.restoreAll());

/** Answers as the host of the site would, with parts replaced. */
async function rulesOf({ page = {}, plain = {}, preview = false } = {}) {
  const reply = ({ status, url, headers, body = "" }) =>
    Object.defineProperty(new Response(body, { status, headers }), "url", { value: url });
  mock.method(globalThis, "fetch", async (url) => {
    if (url.startsWith("http:")) {
      return reply({ status: 301, url, headers: { location: `${ORIGIN}/` }, ...plain });
    }
    return url === `${ORIGIN}/`
      ? reply({ status: 200, url, headers: SECURITY_HEADERS, body: "<title>Home</title>", ...page })
      : reply({ status: 404, url });
  });
  return (await liveProblems(SITE, { origin: ORIGIN, preview })).map(({ rule }) => rule);
}

test("a site that answers as it should has no problems", async () => {
  assert.deepEqual(await rulesOf(), []);
  assert.deepEqual(await rulesOf({ plain: { status: 308 } }), []);
});

test("finds a page that fails, moves away, has no title or loses a header", async () => {
  assert.deepEqual(await rulesOf({ page: { status: 500 } }), ["live-status"]);
  assert.deepEqual(await rulesOf({ page: { url: "https://parked.example/" } }), ["live-redirect"]);
  assert.deepEqual(await rulesOf({ page: { body: "" } }), ["live-title"]);
  const { "X-Frame-Options": _lost, ...headers } = SECURITY_HEADERS;
  assert.deepEqual(await rulesOf({ page: { headers } }), ["live-headers"]);
});

test("a header can hide a page from search engines, and a preview needs it", async () => {
  const page = { headers: { ...SECURITY_HEADERS, "X-Robots-Tag": "noindex" } };
  assert.deepEqual(await rulesOf({ page }), ["live-robots"]);
  assert.deepEqual(await rulesOf({ page, preview: true }), []);
  assert.deepEqual(await rulesOf({ preview: true }), ["live-robots"]);
});

test("finds a host that does not take people to HTTPS", async () => {
  for (const plain of [
    { status: 200, headers: {} },
    { status: 200 },
    { status: 400 },
    { headers: { location: "http://www.example.com/" } },
    { headers: {} },
  ]) {
    assert.deepEqual(await rulesOf({ plain }), ["live-https"]);
  }
});
