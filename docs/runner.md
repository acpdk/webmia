# CI on GitHub-hosted runners

Part of the [foundations](FOUNDATIONS.md).

The repository is public, so its workflows run on GitHub's own runners. Each one runs commands that also work on a
computer. The shared setup (Node.js and the locked packages) is in `.github/actions/setup`.

| Workflow | When | What it runs |
|---|---|---|
| `ci-fast` | Every pull request to `main` | `npm run ci:fast` without network, `npm run advisories`, `npm run age`, a search for secrets in every commit, and the sign-off of a person |
| `ci-full` | Every pull request and every night at 03:37 UTC | `npm run e2e`, `npm run limits`, `npm run coverage`, `npm run advisories`, `npm run signatures`, a security check of the workflows (zizmor) and, on pull requests, `npm run mutants:changed` |
| `nightly` | Every night at 02:17 UTC | `npm run fuzz` and `npm run mutants`: a failed run is the notice |
| `scorecard` | Every Monday at 05:11 UTC and after each merge | [OpenSSF Scorecard](https://scorecard.dev), which publishes a score of how the repository is protected |
| `dependencies` | Every Monday at 04:41 UTC | `npm run outdated` |
| `weekly-count` | Every Monday at 05:23 UTC | `.github/scripts/weekly-count.mjs` over the last seven days of `ci-fast`, `ci-full` and `nightly` |
| `sources` | When a lock file changes in `main`, and every Monday at 05:47 UTC | `.github/scripts/sources.mjs`, which [keeps a copy of each package](dependencies.md#sources-archive) |
| `contribution-gate` | Every 15 minutes | The minimum for pull requests from outside, in [CONTRIBUTING.md](../CONTRIBUTING.md) |

| Command | What fails |
|---|---|
| `npm run lint` | Format and lint |
| `npm run check` | A skill without its sections, a broken link, a guarantee or a limit without a test, a source file without its attack, a plain comment, an error dropped without a reason, a hidden character, a file too long, a workflow with a right nobody approved, and a package that nobody uses, that runs something when installed, that is not from the npm registry or whose license, as the lock file declares it, is not accepted |
| `npm test` | Unit tests, those of the repository's own scripts included, and a few hundred random cases for each thing that reads outside data |
| `npm run fuzz` | The same random tests with 20,000 cases each. `WEBMIA_FUZZ_SEED` repeats the seed that a failure prints |
| `npm run mutants` | Tests that notice fewer than 90 % of the breaks made on purpose in the code. It takes about 15 minutes with four processors |
| `npm run mutants:changed -- <commit>` | A break in a line changed since `<commit>` that no test notices |
| `npm run coverage` | Under 88 % of the lines, 92 % of the branches or 90 % of the functions of `src/`, without counting the browser tests `verify/layout.js`, `verify/reading.js`, `verify/shape.js`, `verify/mould.js` or `verify/first-sight.js`, which run inside a page and only they reach |
| `npm run limits` | A [limit](limits.md) that can be doubled in the code without its tests noticing. Needs Chromium |
| `npm run signatures` | A package that the npm registry did not sign |
| `npm run advisories` | A package with a known vulnerability, in the command or in the template |
| `npm run age -- <commit>` | A locked package, direct or not, that is not in `<commit>` and is less than 7 days old, and Wrangler |
| `npm run outdated` | A package used directly that is more than 30 days behind its latest stable version |

## Rules of `main`

- `main` changes only through a pull request with `ci-fast` and `ci-full` green on top of the latest
  `main`. Nobody can skip this, force a push or delete the branch.
- Pull requests are squash-merged: the title becomes the commit's title, and every commit message,
  sign-offs included, its body. The branch is then deleted.
- To freeze `main`, someone of the project opens an issue with the label `merge-freeze`. `ci-fast` fails
  while it is open; closing it and running `ci-fast` again lifts the freeze. A pull request that was
  already green is not stopped, because there is no merge queue (D15 in [debt.md](debt.md)).

## Tests that fail only sometimes

A test that fails once and passes when repeated is a failure: its cause is looked for, and it is not just run again. More
time or another try is not a fix. `weekly-count` lists the runs that passed only when repeated and the ones that failed on
`main`, by job, in the summary of its run. It never fails on what it counts. A random test prints its seed, and `WEBMIA_FUZZ_SEED`
repeats it.

## Security

- The workflows only read the repository, keep no credentials in the copy they check and use no secrets. `npm run check`
  fails when a workflow asks for a right that is not listed, with its reason, in `scripts/checks/workflows.js`, or gives
  it to the whole workflow instead of to the job that needs it.
- Actions are pinned by commit, and packages are installed without running their scripts. The checks then run
  [without network](dependencies.md#building-offline). Downloads go through `.github/scripts/retry.sh`, and what they
  bring is checked by hash, except Chromium and its system packages, which Playwright and apt install.
- `sources` may write releases. It only downloads and uploads: no package's code runs there.
- `contribution-gate` may comment on and close pull requests. It runs from `main`, reads them only through the API and never
  checks out their code. It does not use `pull_request_target`, where a mistake runs a stranger's code with write access.
- `scorecard` may write its findings in code scanning, and proves which repository publishes the score.
- GitHub's own code scanning (CodeQL), secret scanning and private reports of vulnerabilities are on.
