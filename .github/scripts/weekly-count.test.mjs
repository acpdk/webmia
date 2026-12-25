import assert from "node:assert/strict";
import { test } from "node:test";
import { allPages, count, tally } from "./weekly-count.mjs";

const NOW = Date.parse("2027-01-11T05:23:00Z");
const run = (id, rest) => ({
  id,
  name: "ci-full",
  html_url: `https://x/${id}`,
  run_attempt: 1,
  conclusion: "success",
  event: "pull_request",
  head_branch: "main",
  ...rest,
});

/** An API that answers with the runs of `ci-full` and the jobs of each try. */
function stand(runs, jobs = {}) {
  const asked = [];
  const api = async (_method, path) => {
    asked.push(path);
    if (path.includes("/workflows/")) return { workflow_runs: path.includes("/ci-full.yml/") ? runs : [] };
    const [, id, attempt] = path.match(/runs\/(\d+)\/attempts\/(\d+)\/jobs/);
    const failed = (job) => (typeof job === "string" ? { name: job, conclusion: "failure" } : job);
    return { jobs: (jobs[`${id}.${attempt}`] ?? []).map(failed) };
  };
  return { api, asked };
}

const report = (runs, jobs) => count({ api: stand(runs, jobs).api, repository: "o/r", now: NOW });

test("a list is read to its last page", async () => {
  const pages = [Array(100).fill(1), Array(100).fill(2), [3]];
  const api = async (_method, path) => pages[Number(path.match(/&page=(\d+)/)[1]) - 1];
  assert.equal((await allPages(api, "/x?a=b", (page) => page)).length, 201);
});

test("the count asks for the last seven days", async () => {
  const { api, asked } = stand([]);
  await count({ api, repository: "o/r", now: NOW });
  assert.equal(asked.length, 3);
  assert.ok(asked.every((path) => path.includes(encodeURIComponent(">=2027-01-04T05:23:00.000Z"))));
});

test("a run that passed only the second time names the job that failed", async () => {
  const text = await report([run(1, { run_attempt: 2 }), run(2)], { 1.1: ["site", "ci-full"] });
  assert.match(text, /Finished runs of ci-fast, ci-full and nightly: 2/);
  assert.match(text, /run again: 1\n\n- site: 1\n- ci-full: site \(https:\/\/x\/1\)/);
  assert.match(text, /on main: 0/);
});

test("a run repeated without a failure does not count", async () => {
  assert.match(await report([run(1, { run_attempt: 2 })]), /run again: 0/);
});

test("ci-fast run again after a freeze of main does not count", async () => {
  const steps = [{ name: "main is not frozen", conclusion: "failure" }];
  const jobs = { 1.1: [{ name: "ci-fast", conclusion: "failure", steps }] };
  assert.match(await report([run(1, { run_attempt: 2 })], jobs), /run again: 0/);
});

test("a night that never ended counts, and a run by hand on another branch does not", async () => {
  const text = await report([
    run(1, { conclusion: "cancelled", event: "schedule" }),
    run(2, { conclusion: "failure", event: "workflow_dispatch", head_branch: "x" }),
  ]);
  assert.match(text, /on main: 1\n/);
});

test("a failure counts on main, and not on a pull request that is still being made", async () => {
  const failed = { conclusion: "failure" };
  const text = await report([run(1, { ...failed, event: "schedule" }), run(2, failed)], { 1.1: ["fuzz"] });
  assert.match(text, /on main: 1\n\n- fuzz: 1\n- ci-full: fuzz/);
});

test("the most frequent goes first, then by name", () => {
  assert.deepEqual(tally(["b", "a", "c", "c"]), [
    ["c", 2],
    ["a", 1],
    ["b", 1],
  ]);
});
