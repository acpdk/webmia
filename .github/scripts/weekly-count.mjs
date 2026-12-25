/**
 * Counts two signs of tests that do not give the same answer twice, over the last week: the runs of `ci-fast`
 * and `ci-full` that passed only when they were run again on the same commit, and the failed runs on `main`,
 * where every change has already passed once. See docs/runner.md.
 */
import { restClient } from "./contribution-gate.mjs";

/** The days the count looks back. */
export const DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE = 100;
const WORKFLOWS = ["ci-fast.yml", "ci-full.yml", "nightly.yml"];
/** A scheduled run that passes its time limit is cancelled. */
const FAILED = new Set(["failure", "timed_out", "cancelled"]);
/** Fails on purpose until the freeze ends, and then `ci-fast` is run again. */
const FREEZE_STEP = "main is not frozen";
/** The job that only sums up the others. */
const SUMMARY_JOB = "ci-full";

/** Every item of a paged list at `path`; `items` picks them out of a page. */
export async function allPages(api, path, items) {
  const all = [];
  for (let page = 1; ; page++) {
    const batch = items(
      await api("GET", `${path}${path.includes("?") ? "&" : "?"}per_page=${PAGE}&page=${page}`),
    );
    all.push(...batch);
    if (batch.length < PAGE) return all;
  }
}

/** The finished runs of `workflow` created at or after `since`. */
const runsSince = (api, repository, workflow, since) =>
  allPages(
    api,
    `/repos/${repository}/actions/workflows/${workflow}/runs?status=completed&created=${encodeURIComponent(`>=${since}`)}`,
    (page) => page.workflow_runs,
  );

/** The names of the jobs that failed in a try of a run. */
async function failedJobs(api, repository, run, attempt) {
  const path = `/repos/${repository}/actions/runs/${run.id}/attempts/${attempt}/jobs`;
  const failed = (await allPages(api, path, (page) => page.jobs))
    .filter(({ conclusion }) => FAILED.has(conclusion))
    .filter(
      ({ steps = [] }) => !steps.some((step) => step.name === FREEZE_STEP && step.conclusion === "failure"),
    )
    .map(({ name }) => name);
  return failed.length > 1 ? failed.filter((name) => name !== SUMMARY_JOB) : failed;
}

/** The jobs that failed in each earlier try of a run that passed in the end. */
async function repeatedJobs(api, repository, run) {
  const earlier = Array.from({ length: run.run_attempt - 1 }, (_, index) => index + 1);
  return (await Promise.all(earlier.map((attempt) => failedJobs(api, repository, run, attempt)))).flat();
}

/** How many times each name appears, most frequent first, then by name. */
export function tally(names) {
  const counts = new Map();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].sort(([a, countA], [b, countB]) => countB - countA || (a < b ? -1 : 1));
}

function section(heading, found) {
  return [
    `### ${heading}: ${found.length}`,
    "",
    ...tally(found.flatMap(({ jobs }) => jobs)).map(([job, count]) => `- ${job}: ${count}`),
    ...found.map(({ name, url, jobs }) => `- ${name}: ${jobs.join(", ") || "no failed job"} (${url})`),
    "",
  ];
}

/** Gathers the count of the `DAYS` before `now` and returns it as Markdown, which also reads well in a log. */
export async function count({ api, repository, now }) {
  const since = new Date(now - DAYS * DAY_MS).toISOString();
  const runs = [];
  for (const workflow of WORKFLOWS) runs.push(...(await runsSince(api, repository, workflow, since)));
  const repeated = [];
  const failed = [];
  for (const run of runs) {
    const named = (jobs) => ({ name: run.name, url: run.html_url, jobs });
    if (run.conclusion === "success" && run.run_attempt > 1) {
      const jobs = await repeatedJobs(api, repository, run);
      if (jobs.length > 0) repeated.push(named(jobs));
    }
    if (FAILED.has(run.conclusion) && run.event !== "pull_request" && run.head_branch === "main") {
      failed.push(named(await failedJobs(api, repository, run, run.run_attempt)));
    }
  }
  return [
    `## Weekly count since ${since}`,
    "",
    `Finished runs of ci-fast, ci-full and nightly: ${runs.length}`,
    "",
    ...section("Passed only when run again", repeated),
    ...section("Failed on main", failed),
  ].join("\n");
}

/** The entry point of the workflow, which passes everything in the environment. */
export async function main(env = process.env, now = Date.now()) {
  const api = restClient(env.GITHUB_API_URL, env.GITHUB_TOKEN);
  process.stdout.write(await count({ api, repository: env.GITHUB_REPOSITORY, now }));
}
