/** Attack: tests/fuzz/live.test.js */
import { randomBytes } from "node:crypto";
import { SECURITY_HEADERS } from "../headers.js";
import { oneLine, readDocument } from "./document.js";

const TIMEOUT = 20_000;
const MAX_BYTES = 5_000_000;

const error = (rule, page, detail) => ({ rule, level: "error", page, detail });

async function get(url, redirect = "follow") {
  const response = await fetch(url, { redirect, signal: AbortSignal.timeout(TIMEOUT) });
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > MAX_BYTES) {
      throw new Error("the answer is too large");
    }
    chunks.push(chunk);
  }
  return { response, body: Buffer.concat(chunks).toString("utf8") };
}

async function pageLiveProblems(origin, page, preview) {
  const { response, body } = await get(origin + page.path);
  if (response.status !== 200) {
    return [error("live-status", page.path, `answers ${response.status}`)];
  }
  if (new URL(response.url).origin !== origin) {
    return [error("live-redirect", page.path, `redirects to ${response.url}`)];
  }
  const document = readDocument(body);
  const problems = [];
  if (document.byName("title")[0]?.text !== oneLine(page.title)) {
    problems.push(error("live-title", page.path, "does not show the title of site.yaml: an old version?"));
  }
  const noindex = document.noindex || /noindex/i.test(response.headers.get("x-robots-tag") ?? "");
  if (noindex !== (preview || !page.index)) {
    problems.push(error("live-robots", page.path, noindex ? "asks not to be indexed" : "can be indexed"));
  }
  const missing = Object.entries(SECURITY_HEADERS).filter(
    ([name, value]) => response.headers.get(name) !== value,
  );
  if (missing.length > 0) {
    problems.push(
      error("live-headers", page.path, `missing or changed: ${missing.map(([name]) => name).join(", ")}`),
    );
  }
  return problems;
}

async function errorPageProblems(origin) {
  const path = `/webmia-${randomBytes(6).toString("hex")}/`;
  const { response } = await get(origin + path);
  return response.status === 404 ? [] : [error("live-404", path, `answers ${response.status}, not 404`)];
}

async function redirectProblems(origin) {
  if (!origin.startsWith("https:")) {
    return [error("live-https", "/", "is not served over HTTPS")];
  }
  const { response } = await get(origin.replace("https:", "http:"), "manual");
  const location = response.headers.get("location") ?? "";
  const redirects = response.status >= 300 && response.status < 400 && location.startsWith("https://");
  return redirects
    ? []
    : [
        error(
          "live-https",
          "/",
          "http:// does not redirect to https://: turn it on in the panel of the host",
        ),
      ];
}

/** Checks the published site from outside, the way a visitor gets it. */
export async function liveProblems(site, { origin, preview }) {
  const checks = [
    ...site.pages.map((page) => [page.path, () => pageLiveProblems(origin, page, preview)]),
    ["/", () => errorPageProblems(origin)],
    ["/", () => redirectProblems(origin)],
  ];
  const problems = [];
  for (const [page, check] of checks) {
    const found = await check().catch((cause) => [
      error("live-connection", page, `cannot be reached: ${cause.cause?.message ?? cause.message}`),
    ]);
    problems.push(...found);
  }
  return problems;
}
