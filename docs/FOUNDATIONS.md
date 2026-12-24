# Foundations

## What it is and for whom

WebmIA lets a person who does not program get a website that is well made and online, by talking to an
AI agent. The skills hold the craft; the command does what must not depend on a model's opinion.

It is a base to build on: a new skill, check, host or country is one more piece beside the others.

## Pillars, in order

They are goals, not promises. What holds today, each with its tests, is in the
[guarantees](#what-is-guaranteed), and every gap is in the [known debt](debt.md).

1. **Safe for the visitor and the owner.** Nothing goes online unverified or without approval, and
   everything can be undone.
2. **Private and accessible for anyone, anywhere.** The strict baseline is the default in every country.
3. **Honest.** No invented facts, unless the whole site says that it is an example. No manipulation, no claims
   about checks that did not run.
4. **Distinctive and light.** Each site has its own idea, looks like current studio work and works on a
   modest phone.

When two collide, the earlier one wins, and the pull request says so.

## Principles

- **Solid before large.** A shortcut or a gap is written down as [debt](debt.md) with its reason and the version
  that removes it. Critical debt goes before anything new.
- **Safe without knowing how.** Whoever uses it does not have to configure anything to be protected.
- **Closed when in doubt.** A check that cannot finish is a check that failed.
- **Nothing is announced before it exists.** The README says what works, with its test, and what does not.
- **Small.** Before writing something, look for a package that is maintained and widely used; before adding a
  package, for a way without it. No compatibility with old versions of a format.
- **Checked by a machine.** A rule that a program can check is checked in every pull request. One that is only
  written down is forgotten.

## What is guaranteed

Each guarantee is a sentence that a test can prove, in a file of its own under `docs/guarantees/`, named after its
heading. `npm run check` fails when one has no test, when a named test does not exist, when what is not tested has no row
in the [debt](debt.md), or when this document does not link to it. A new guarantee is a new file.

| About | Guarantees |
|---|---|
| Publishing | [Only a checked build is uploaded](guarantees/only-a-checked-build-is-uploaded.md) · [nothing changes without yes](guarantees/nothing-changes-without-yes.md) · [nothing is taken over](guarantees/nothing-is-taken-over.md) · [publishing works on a real Cloudflare account](guarantees/publishing-works-on-a-real-cloudflare-account.md) (not tested yet) |
| Your files | [No foreign file is lost over SFTP](guarantees/no-foreign-file-is-lost-over-sftp.md) · [a cut can be put right](guarantees/a-cut-can-be-put-right.md) · [no folder with content is written](guarantees/no-folder-with-content-is-written.md) |
| Privacy | [No cookies, storage or other companies](guarantees/no-cookies-storage-or-other-companies.md) · [the legal pages name who answers](guarantees/the-legal-pages-name-who-answers.md) · [no country is assumed](guarantees/no-country-is-assumed.md) |
| Honesty | [No unconfirmed number is uploaded](guarantees/no-unconfirmed-number-is-uploaded.md) · [an invented business says so](guarantees/an-invented-business-says-so.md) · [what search engines are told is on the site](guarantees/what-search-engines-are-told-is-on-the-site.md) · [a decision is on the page that proves it](guarantees/a-decision-is-on-the-page-that-proves-it.md) |
| Design and access | [No covered text](guarantees/no-covered-text.md) · [words and menus work on a phone](guarantees/words-and-menus-work-on-a-phone.md) · [interactive parts work for everyone](guarantees/interactive-parts-work-for-everyone.md) · [the template's own look never goes online](guarantees/the-templates-own-look-never-goes-online.md) |
| The command | [One answer and a documented exit code](guarantees/one-answer-and-a-documented-exit-code.md) · [a silent server cannot hang the command](guarantees/a-silent-server-cannot-hang-the-command.md) |

## How it fits together

`site.yaml` is the only source of truth. `init` creates the project from it, `build` adds the headers,
`verify` compares the result with it, and `deploy` reads the target from it.

| Module | Knows about |
|---|---|
| `site-file.js`, `business.js`, `draw.js`, `paths.js`, `headers.js`, `legal/`, `verify/document.js`, `verify/rules.js`, `verify/site-rules.js`, `verify/facts.js`, `verify/findable.js`, `deploy/sftp-plan.js`, `pack/platforms.js`, `pack/zip.js` | Data only |
| `build.js`, `init.js`, `pack/index.js`, `dist.js`, `verify/browser.js`, `verify/layout.js`, `verify/reading.js`, `verify/shape.js`, `verify/mould.js`, `verify/look.js`, `verify/first-sight.js`, `verify/live.js`, `verify/index.js`, `process.js`, `deploy/remote.js` | Files, browser, network |
| `deploy/index.js` | What is the same in every host: the plan, the approval and the gate |
| `deploy/cloudflare.js`, `deploy/sftp.js` | One host each, with the same six operations |
| `cli.js`, `envelope.js` | Arguments and answers |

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

## Law

The laws that apply depend on where the operator is and whom the site addresses, so `site.yaml` asks
both and assumes neither. The command enforces what a machine can check in any country: no cookies, no
storage, nothing from other companies, and both legal pages linked everywhere, with the operator's name
and email and where to complain: the authority of each country, or a single one for the whole European
Economic Area. `webmia legal` lists the law, the deadline and the duties of
68 countries with their sources (`src/legal/countries.js`), and says which ones nobody has looked up. It
warns until a professional has reviewed the texts.

## Code

- **Names** say what something is or does, without abbreviations: one word for each idea in the whole project.
- **Functions** are short and do one thing; files stay under 500 lines. Rules are pure functions over data, and
  only the modules of the second row of the table above touch files, programs or the network.
- **Comments** are only documentation (`/** */`) of what is not obvious. If a block needs one to be understood, it
  needs a better name. The exceptions are read by a machine: `// Discarded:`, and the directives of the tools,
  each with its reason.
- **Errors** are never dropped in silence. Where one does not matter, a line `// Discarded: <why>` says so.
- **Outside data** (`site.yaml`, built pages, answers of a server or a program, arguments) is checked once, where it enters.
  Each file of `src/` starts with `/** Attack: <test> */`, the test that sends it hostile input, or with why none
  can reach it.
- **Limits** are constants with a name, listed with their tests in [limits.md](limits.md).
- **Programs** run without a shell, with a time limit and without the user's secrets.

## Quality and verification

- Almost all the code, tests and documents are written by language models, in small pull requests with one goal
  each. A person answers for each one, but nobody has read every line by hand, and there has been **no external
  audit**.
- Each pull request is reviewed before it is merged, for mistakes, security, clarity and what can be removed. A bug
  fix brings the test that failed.
- A finding counts when something reproduces it, and what reproduces it stays as a test.
- The debt that a change adds is fixed in it or written in [debt.md](debt.md).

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
| Known vulnerabilities, age of new packages | `ci-fast` | npm's advisories; versions less than 7 days old | What nobody has reported |
| Search for secrets (gitleaks) | `ci-fast` | Keys and passwords in any commit | Those that look like ordinary text |
| `npm run e2e` | `ci-full` | A whole site in Chromium, and the checks that need a browser | Other browsers, real phones |
| `npm run coverage` | `ci-full` | That the tests run nearly all of `src/` | Whether they would notice a mistake |
| `npm run mutants:changed` (Stryker) | `ci-full`, on pull requests | Each changed line is broken on purpose, and some test notices | The files left out of `stryker.config.json` (D16) |
| `npm run mutants` | `nightly` | The same for all those files, with a minimum | The same files |
| zizmor, CodeQL | `ci-full`, GitHub | Known mistakes in the workflows and in the code | The rest |
| OpenSSF Scorecard | Weekly and after each merge | How the repository is protected, with a public score | The code |
