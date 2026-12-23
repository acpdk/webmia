# Checks and rules of the repository

The repository is public, so its workflows run on GitHub's own runners. Each one runs commands that
also work on a computer.

| Workflow | When | What it runs |
|---|---|---|
| `ci-fast` | Every pull request to `main` | `npm run ci:fast` without network, `npm run advisories`, `npm run age`, a search for secrets in every commit, and the sign-off of a person |
| `ci-full` | Every pull request and every night at 03:37 UTC | `npm run e2e`, `npm run coverage`, `npm run advisories` and a security check of the workflows (zizmor) |
| `dependencies` | Every Monday at 04:41 UTC | `npm run outdated` |
| `contribution-gate` | Every 15 minutes | The minimum for pull requests from outside, in [CONTRIBUTING.md](../CONTRIBUTING.md) |

| Command | What fails |
|---|---|
| `npm run lint` | Format and lint |
| `npm run check` | A skill without its sections, a broken link, a guarantee without a test, a file over 500 lines, a package that is not from the npm registry or whose license, as the lock file declares it, is not accepted |
| `npm test` | Unit tests, those of the repository's own scripts included |
| `npm run coverage` | Under 85 % of lines, branches or functions of `src/`, without counting the browser tests `verify/layout.js` or `verify/reading.js`, which run inside a page and only they reach |
| `npm run advisories` | A package with a known vulnerability, in the command or in the template |
| `npm run age -- <commit>` | A locked package, direct or not, that is not in `<commit>` and is less than 7 days old, and Wrangler |
| `npm run outdated` | A package used directly that is more than 30 days behind its latest stable version |

## Rules

- `main` changes only through a pull request with `ci-fast` and `ci-full` green on top of the latest
  `main`. Nobody can skip this, force a push or delete the branch.
- Pull requests are squash-merged: the title becomes the commit's title, and every commit message,
  sign-offs included, its body. The branch is then deleted.
- To freeze `main`, someone of the project opens an issue with the label `merge-freeze`. `ci-fast` fails
  while it is open; closing it and running `ci-fast` again lifts the freeze. A pull request that was
  already green is not stopped, because there is no merge queue (D15 in [debt.md](debt.md)).
- Actions are pinned by commit, permissions are the minimum, and packages are installed without running
  their scripts. Downloads go through `.github/scripts/retry.sh`, and what they bring is
  checked by hash, except Chromium and its system packages, which Playwright and apt install.
