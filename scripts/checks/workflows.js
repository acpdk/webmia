import { parse } from "yaml";
import { matching } from "./files.js";

const WORKFLOW = /^\.github\/workflows\/.*\.ya?ml$/;
/** What a workflow may do besides reading the code, and what for. Anything else fails. */
const PERMISSIONS = new Map([
  ["ci-fast ci-fast issues: read", "sees whether main is frozen"],
  ["contribution-gate gate pull-requests: write", "closes and comments on pull requests"],
  ["sources archive contents: write", "uploads the packages to the releases"],
  ["weekly-count count actions: read", "reads the runs and their jobs"],
  ["scorecard analysis security-events: write", "shows the findings in code scanning"],
  ["scorecard analysis id-token: write", "proves which repository publishes the score"],
]);
const DOWNLOAD =
  /^(?!\s*#).*\b(?:curl .*https:\/\/(?!registry\.npmjs\.org\b)|wget |npm (?:ci|install)|npx \S+ install)/;

function permissionProblems(name, { permissions, jobs }) {
  const isReadOnly = JSON.stringify(permissions) === '{"contents":"read"}';
  const asked = Object.entries(jobs).flatMap(([job, { permissions: own = {} }]) =>
    Object.entries(own)
      .filter(([scope, access]) => !(scope === "contents" && access === "read"))
      .map(([scope, access]) => `${name} ${job} ${scope}: ${access}`),
  );
  return [
    ...(isReadOnly ? [] : ["permissions of the whole workflow must be contents: read, and no more"]),
    ...asked
      .filter((entry) => !PERMISSIONS.has(entry))
      .map((entry) => `a permission nobody approved: ${entry}`),
  ];
}

const jobProblems = ([name, job]) => [
  ...(job["timeout-minutes"] ? [] : [`${name} has no timeout-minutes`]),
  ...job.steps
    .filter(({ uses }) => uses?.startsWith("actions/checkout@"))
    .filter((step) => step.with?.["persist-credentials"] !== false)
    .map(() => `${name} leaves the token in the copy of the repository: persist-credentials: false`),
  ...stepProblems(name, job.steps),
];

const stepProblems = (name, steps) => [
  ...steps
    .filter(({ uses }) => uses && !/^\$?\.?\/|@[0-9a-f]{40}$/.test(uses))
    .map(({ uses }) => `${name} uses ${uses}, which is not pinned by commit`),
  ...steps
    .flatMap(({ run }) => (run ?? "").replaceAll("\\\n", " ").split("\n"))
    .filter((line) => DOWNLOAD.test(line) && !line.includes(".github/scripts/retry.sh"))
    .map((line) => `${name} downloads without retry.sh: ${line.trim()}`),
];

/** The rights of each workflow, its time limits, pinned actions and downloads that try again. */
export function workflows(files) {
  return [
    ...matching(files, WORKFLOW).flatMap(([path, text]) => {
      const workflow = parse(text);
      return [
        ...permissionProblems(workflow.name, workflow),
        ...("pull_request_target" in workflow.on
          ? ["pull_request_target runs foreign code with our token"]
          : []),
        ...Object.entries(workflow.jobs).flatMap(jobProblems),
      ].map((problem) => `${path}: ${problem}`);
    }),
    ...matching(files, /^\.github\/actions\/.*\.ya?ml$/).flatMap(([path, text]) => {
      const { name, runs } = parse(text);
      return stepProblems(name, runs.steps).map((problem) => `${path}: ${problem}`);
    }),
  ];
}
