# WebmIA: Foundations

Status: the reference for every design decision, together with [architecture.md](architecture.md),
[debt.md](debt.md) and [roadmap.md](roadmap.md). Changes to any of them go through a reviewed pull request.

## Vision

WebmIA is a base, not a finished product. It lets a person who does not program get a website that is well
made and online, by talking to an AI agent. The skills hold the craft; the command does what must not depend
on a model's opinion. A new skill, check, host or country is one more piece beside the others, and the base
assumes nothing about the agent, the trade, the country or the language.

WebmIA has four pillars, in this order. They are our goals, the direction every decision takes, and no decision
lowers one of them. When two collide, the earlier one wins, and the pull request says so. They do not describe
what WebmIA already is: what holds today, with its tests, is in the [guarantees](guarantees.md), and every gap is a
row of the [known debt](debt.md) with the stage that closes it.

1. **Safe for the visitor and the owner.** Nothing goes online unverified or without approval, and
   everything can be undone. Nobody has to configure anything to be protected.
2. **Private and accessible for anyone, anywhere.** The strict baseline is the default in every country: no
   cookies, no trackers, nothing from other companies. WebmIA itself sends no telemetry, and every connection it makes is
   [listed](architecture.md#connections-webmia-makes).
3. **Honest.** No invented facts, unless the whole site says that it is an example. No manipulation, and no claims
   about checks that did not run.
4. **Distinctive and light.** Each site has its own idea, looks like current studio work and works on a
   modest phone.

**Easy to build on, in service of the pillars.** Adding a skill, a check or a host should be easy: one folder or
one module, a [standard to follow](skills.md) and a command that says what is missing. This never ranks
above the pillars.

**Design for the finished base.** Every decision is taken for the base as it will be when complete. No tool,
package or code is added that will have to be removed later. When a stage cannot avoid a temporary piece, it is
written in the [known debt](debt.md) with the reason and the stage that removes it.

## Goals

What we work towards; the [vision](#vision) says why.

1. **Safety**: what is published is exactly what was checked, approved by a person, and can be undone.
2. **Privacy and access**: a site that asks its visitors for nothing and that anyone can use, in any country.
3. **Honesty**: every fact comes from the person, and every claim about a check from a check that ran.
4. **Distinction and speed**: sites that do not look alike and weigh little.
5. **Ease of building on top**: a new skill, check, host or country without changing the others.
6. **Maintainability**: small modules with clear boundaries, one style, and rules that a machine checks.

## Principles

- **Solidity before features.** A shortcut or a gap is written down as [debt](debt.md) with its reason and the stage
  that removes it. Critical debt goes before anything new. Work counts as done only with its tests and the
  review; otherwise it is started.
- **Maximum result with minimum code.** One general mechanism beats many special cases. No file of code passes 500
  lines, no compatibility is kept with old versions of a format before the first release, and dead code goes.
- **Own design, proven code.** Before writing something, look for a package that is maintained and widely used;
  before adding a package, for a way without it ([which one is accepted](dependencies.md#which-package-is-accepted)).
- **Safe without knowing how.** Whoever uses it does not have to configure anything to be protected.
- **Closed when in doubt.** A check that cannot finish is a check that failed. Without evidence, nothing is trusted.
- **Every host behind one contract.** A host is one module with the same six operations; the rest of the code does not
  know which one it is.
- **Faults stay contained.** A site, a server or a page that misbehaves ends in a clear error, within a time, and leaves
  nothing half done that cannot be put right.
- **Nothing is announced before it exists.** The README says what works, with its test, and what does not.
- **Checked by a machine.** A rule that a program can check is checked in every pull request. One that is only
  written down is forgotten.
- **Measure before optimizing, verify before trusting.**

## Where it runs

- **To make a site**: macOS or Linux, or Windows through WSL, with Node.js 22.18 or later. The browser checks need
  Chromium. Any agent that reads [Agent Skills](https://agentskills.io) can use it.
- **To publish**: Cloudflare Workers, or any host with SFTP. For the rest, a package to upload by hand.
- **To visit a site**: any browser. The checks open pages in Chromium only, at widths from 320 to 2560 px, with little
  motion and with all of it.

Windows without WSL is [debt D5](debt.md).

## Lessons so far

Each one was found in a trial site or in a review, and became a rule.

| What happened | What we keep |
|---|---|
| The first sites passed every check and looked twenty years old ([#5](https://github.com/acpdk/webmia/pull/5)) | Passing the checks is not being good: the template's own look cannot be published, and another agent scores the design |
| A size limit for every script left the pages still ([#7](https://github.com/acpdk/webmia/pull/7)) | What loads at once stays small; what arrives later may weigh more |
| An invented business could not be finished, because nobody could confirm its facts ([#8](https://github.com/acpdk/webmia/pull/8)) | A site is real or an example, and an example says so on every page |
| Two sites that shared a folder on a server could undo each other ([#10](https://github.com/acpdk/webmia/pull/10)) | Every record says what it is about, and a foreign one is refused |
| Sites from ten very different sentences came out alike ([#13](https://github.com/acpdk/webmia/pull/13)) | No sample sites or ordered lists of ideas: a model copies them. The structure is drawn at random |
| Psychology, search and brand were named in the plans and no site showed them ([#14](https://github.com/acpdk/webmia/pull/14)) | A decision carries the words that prove it on the page |

## Architecture decisions

In [architecture.md](architecture.md).

## Code conventions

- **Language**: identifiers, files, commits and documents in English.
- **Names** say what something is or does, without abbreviations: one word for each idea in the whole project.
- **Functions** are short and do one thing; files stay under 500 lines. Rules are pure functions over data, and
  only the modules of the second row of [this table](architecture.md#modules) touch files, programs or the network.
- **Comments** are only documentation (`/** */`) of what is not obvious. If a block needs one to be understood, it
  needs a better name. The exceptions are read by a machine: `// Discarded:`, and the directives of the tools,
  each with its reason.
- **Errors** are never dropped in silence. Where one does not matter, a line `// Discarded: <why>` says so.
- **Outside data** (`site.yaml`, built pages, answers of a server or a program, arguments) is checked once, where it enters.
  Each file of `src/` starts with `/** Attack: <test> */`, the test that sends it hostile input, or with why none
  can reach it.
- **Limits** are constants with a name, listed with their tests in [limits.md](limits.md).
- **Programs** run without a shell, with a time limit and without the user's secrets.
- **Packages** are pinned to an exact version, for the reasons in [dependencies.md](dependencies.md). The version of
  Node.js that the project itself uses is in `.nvmrc`.

## Repository layout

```
webmia/
├── bin/        the `webmia` command
├── src/        its code: verify/ has the checks, deploy/ the hosts, pack/ the packages, legal/ the countries
├── template/   the Astro project that `webmia init` copies
├── skills/     the skills
├── tests/      unit tests; fuzz/ has the random ones, e2e/ those in a browser
├── scripts/    the checks of the repository
└── docs/
```

## Security model

| Threat | Defence | Guarantee |
|---|---|---|
| Publishing something other than what was checked | The report carries the hashes of `dist/` and `site.yaml`; any change cancels it. It protects from mistakes, not from an agent that forges the report | [only a checked build is uploaded](guarantees/only-a-checked-build-is-uploaded.md) |
| An agent publishes on its own | `publish`, `preview` and `rollback` only show a plan without `--yes`; the skill asks the person. An agent that ignores its skill could still pass `--yes` | [nothing changes without yes](guarantees/nothing-changes-without-yes.md) |
| A server that is not the user's | The SFTP host key must match `site.yaml`; there is no "accept any key" | [the server is the expected one](guarantees/the-server-is-the-expected-one.md) |
| A tampered or hostile server | Its records and answers are validated; paths that leave the site's folder, also through a link, are refused, and so is a backup that is not what was saved. Every operation has a deadline, and what is read has a [limit](limits.md) | [a tampered server stays outside](guarantees/a-tampered-server-stays-outside.md), [it cannot hang the command](guarantees/a-silent-server-cannot-hang-the-command.md) |
| Losing the user's files | Foreign files are never replaced without `--adopt`. They, and files edited by hand on the server, are copied first, and those copies are never deleted | [no foreign file is lost](guarantees/no-foreign-file-is-lost-over-sftp.md), [nothing is taken over](guarantees/nothing-is-taken-over.md) |
| Leaking secrets | Read only from the environment; not saved, printed or handed to other programs | [secrets are not shown or handed on](guarantees/secrets-are-not-shown-or-handed-on.md) |
| Third-party code on the site | The security policy allows only the site's own files; `verify` refuses inline code, scripts with tracking functions, styles that load from other servers, and kinds of file a host could run | [no cookies, storage or other companies](guarantees/no-cookies-storage-or-other-companies.md), [the same security headers everywhere](guarantees/the-same-security-headers-everywhere.md) |
| Command injection | Programs run without a shell, and values in arguments are validated | [no value becomes a command](guarantees/no-value-becomes-a-command.md) |

Out of scope: a compromised computer, and the code of the site itself, which runs when it is built.

## Quality and verification

- Almost all the code, tests and documents are written by language models, in small pull requests with one goal
  each. A person answers for each one, but nobody has read every line by hand, and there has been **no external
  audit**.
- Each pull request is reviewed before it is merged, for mistakes, security, clarity and what can be removed. A bug
  fix brings the test that failed.
- A finding counts when something reproduces it, and what reproduces it stays as a test.
- The review also asks of every change whether it will have to be removed later (then it is not added, unless it is
  written as debt) and whether it makes building on the base easier or harder.
- The debt that a change adds is fixed in it or written in [debt.md](debt.md). Debt already written about the code it
  touches is fixed on the way when that is cheap.
- A change that publishes, reads outside data or guards a secret also gets a review that tries to break the guarantees.
- A pull request merges only when `ci-fast` and `ci-full` pass and its review is clean.
- Every stage of the [roadmap](roadmap.md) ends with a full review of the debt and the documents, and with one that
  tries to break `main`, made by a reviewer other than the authors of the code.

### What each tool covers

| Tool | Runs in | Covers | Does not cover |
|---|---|---|---|
| `npm run lint` (Biome) | `ci-fast` | Format, likely mistakes, unused code | What the code means |
| `npm run check`: text | `ci-fast` | No hidden or reordering characters (CVE-2021-42574), no conflict left, no file too long to read | Letters that look like others |
| `npm run check`: code | `ci-fast` | Only documentation comments, a reason for each discarded error, nothing that counts what is missing as true, and an attack for each source file that the named test really loads | Whether the reason is right or the attack is good; forms written in another way |
| `npm run check`: documents | `ci-fast` | Links, and that guarantees, limits, tests and debt name things that exist | Whether a test proves what the sentence says |
| `npm run check`: skills | `ci-fast` | The sections, the size and the list that installs them | Whether the advice is good: only trials show it |
| `npm run check`: workflows | `ci-fast` | Rights of the token, time limits, actions pinned by commit, downloads that try again | What a pinned action does |
| `npm run check`: packages | `ci-fast` | Source, hash and license of each package, the ones that run something when installed, and the ones nobody uses | The code of the packages |
| Unit tests | `ci-fast` | What each rule accepts and refuses, publishing against servers made for the test, and a cut at every step of an upload | A real host (D1 and D2 in the [debt](debt.md)) |
| Random tests (fast-check) | `ci-fast`, longer in `nightly` | What reads outside data ends in an answer or a clear error, quickly, whatever arrives | Mistakes that need a very particular input |
| `npm run limits` | `ci-full` | Each limit is doubled in the code, and its tests notice | Limits without a constant, and the one not tested |
| Known vulnerabilities, age of new packages | `ci-fast` | npm's advisories; versions less than 7 days old | What nobody has reported |
| `npm run signatures` | `ci-full` | Each package was signed by the npm registry | What the package does |
| Search for secrets (gitleaks) | `ci-fast` | Keys and passwords in any commit | Those that look like ordinary text |
| `npm run e2e` | `ci-full` | A whole site in Chromium, and the checks that need a browser | Other browsers, real phones |
| `npm run coverage` | `ci-full` | That the tests run nearly all of `src/` | Whether they would notice a mistake |
| `npm run mutants:changed` (Stryker) | `ci-full`, on pull requests | Each changed line is broken on purpose, and some test notices | The files left out of `stryker.config.json` (D16) |
| `npm run mutants` | `nightly` | The same for all those files, with a minimum | The same files |
| zizmor, CodeQL | `ci-full`, GitHub | Known mistakes in the workflows and in the code | The rest |
| OpenSSF Scorecard | Weekly and after each merge | How the repository is protected, with a public score | The code |
| `weekly-count` | Weekly | Tests that fail and then pass without a change | Those that nobody ran again |

## Known debt

In [debt.md](debt.md).

## Roadmap

In [roadmap.md](roadmap.md).
