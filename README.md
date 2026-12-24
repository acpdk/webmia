# WebmIA

Skills and a command line that take a website from a first idea to a published, verified site, with
any AI agent.

> **Almost all of WebmIA was written by language models**: its code, tests, skills and documents. Read
> [what that means](#what-that-means-for-you) before you rely on it.

You write one sentence. The agent works out what you mean, plans and writes every page, designs it, builds
it in [Astro](https://astro.build), checks it in a real browser, and publishes it to Cloudflare or to your
hosting over SFTP once you approve, or leaves it packed for any other platform. Inspired by [ForjIA](https://github.com/acpdk/forjia), which does
the same for games.

## State

Version 0.1, the shortest complete path. What works:

| Part | What it does |
|---|---|
| Skills | `web-start`, `site-strategy`, `brand`, `honest-persuasion`, `search-and-answers`, `copywriting`, `art-direction`, `astro-build`, `privacy-legal`, `verify`, `deploy` |
| Checks | Structure, links, accessibility (axe), privacy, security, weight, numbers nobody confirmed, covered or crossed text at seven widths, large holes, sliders at both ends, pages made as every model makes them, a first screen that does not say what, where and what to do, what search engines are told, the name on every page, text that only a script writes, the decisions of each discipline, parts of the template left undesigned, pages with hardly any text, phone and desktop captures |
| Publishing | Preview, publish, check live and roll back on Cloudflare Workers and SFTP. A package ready to upload for Cloudflare, Netlify, Vercel, GitHub Pages, Firebase, Azure, Apache (cPanel, Plesk), nginx and IIS |
| Law | One strict baseline for any country, plus the law, authority and duties of 68 countries, with sources. `verify` refuses a privacy page that does not say where to complain. Not legal advice |

What does not exist yet: shops, user accounts, contact forms, analytics, blogs, and uploading by itself
to platforms other than Cloudflare and SFTP. **Publishing to a real Cloudflare account has not been tested yet**, only against a stand-in
and Cloudflare's local server. See [docs/debt.md](docs/debt.md) and [docs/roadmap.md](docs/roadmap.md).

## Principles

Four pillars, in this order. They are goals, not promises: what holds today is in the
[guarantees](docs/FOUNDATIONS.md#what-is-guaranteed), each with its tests, and every gap in the
[known debt](docs/debt.md).

1. **Safe for the visitor and the owner.** Nothing goes online unverified or without approval, and it can be undone.
2. **Private and accessible for anyone, anywhere.** No cookies, no trackers, no country taken for granted.
3. **Honest.** No invented facts, and no claims about checks that did not run.
4. **Distinctive and light.** Each site has its own idea and works on a modest phone.

Solidity comes before features: every shortcut is written down, and the critical ones go first.

## What that means for you

- **Nobody outside the project has audited it**, and nobody has read every line by hand.
- **Tools check what a review cannot.** Every change goes through tests against hostile servers and files, random
  input, a browser, and code broken on purpose to see whether the tests notice.
  [What each tool covers](docs/FOUNDATIONS.md#what-each-tool-covers), and what it does not, is listed.
- **Its limits are public**: the [debt](docs/debt.md) and [how much it takes](docs/limits.md) of each thing.
- **Look at your site before you publish it.** The command stops what a machine can see; you answer for the rest.

## Help

Try it and say what got in the way, publish to a real host, or break one of its guarantees:
[CONTRIBUTING.md](CONTRIBUTING.md) says where to start. Security problems go in
[private](SECURITY.md).

## Install

Needs [Node.js](https://nodejs.org) 22.18 or later, on macOS or Linux (on Windows, use WSL).

```sh
npm install -g github:acpdk/webmia
```

WebmIA is not on the npm registry: do not run `npx webmia`, that name is not ours.

In Claude Code, add the skills:

```text
/plugin marketplace add acpdk/webmia
/plugin install webmia@webmia
```

For another agent, copy the folders in `skills/` to the place where it reads skills. Then ask it for
a website.

The browser checks need Chromium. If you do not have it, run
`npx playwright-core@1.66.0 install chromium`, or set `WEBMIA_CHROMIUM` to the path of yours.

## Commands

```sh
webmia draw                               # three ways to build the home page, at random and with nothing in common
webmia init my-site --answers site.yaml   # create the project from a filled-in site file
cd my-site && npm ci
webmia build --preview                    # build a version that search engines will not index
webmia verify --browser                   # check files and pages; save the report and captures
webmia deploy preview --yes               # upload it to a preview address
webmia build && webmia verify --browser   # the real version
webmia deploy publish                     # show the plan; add --yes to publish
webmia legal                              # what each country of site.yaml asks for
webmia pack netlify                       # or leave a package to upload by hand; "all" for every platform
webmia deploy verify                      # check the live site from outside
webmia deploy rollback                    # go back; shows the plan first
```

Every command prints one JSON envelope: `ok`, `summary`, `data`, `warnings` and `next`. Exit codes: 0
done, 1 failed, 2 bad input, 3 something is not installed. [The site file](skills/web-start/references/site-file.md)
explains `site.yaml`.

## Development

```sh
npm ci && npm ci --prefix template --ignore-scripts
npm run ci:fast    # lint, repository checks and tests, without network
npm run ci:full    # adds coverage, known vulnerabilities and a whole site in a browser
```

| Checks | When |
|---|---|
| `ci-fast` | Every pull request: lint, repository checks, tests, packages and secrets |
| `ci-full` | Every pull request and every night: a site in a browser, coverage, and each changed line broken on purpose |
| `nightly` | Every night: long random tests, and all the code broken on purpose |

Nothing reaches `main` without the first two. [docs/ci.md](docs/ci.md) explains them.

| Folder | Content |
|---|---|
| `src/` | The command: `verify/` has the checks, `deploy/` the hosts |
| `template/` | The Astro project that `webmia init` copies |
| `skills/` | The skills |
| `tests/` | Unit tests; `fuzz/` has the random ones and `e2e/` those in a browser |
| `scripts/` | The checks of the repository |
| `docs/` | [Foundations](docs/FOUNDATIONS.md) with the guarantees, [limits](docs/limits.md), [debt](docs/debt.md), [roadmap](docs/roadmap.md), [dependencies](docs/dependencies.md), [how to write a skill](docs/AUTHORING.md), [checks and rules](docs/ci.md) |

## License

[Apache-2.0](LICENSE). Keep the [NOTICE](NOTICE) in every derivative work. The sites you make with
WebmIA are yours. The packages it uses keep their own licenses, listed in
[docs/dependencies.md](docs/dependencies.md).
