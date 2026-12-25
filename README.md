# WebmIA

Skills and a command line that take a website from a first idea to a published, verified site, with
any AI agent.

> **Almost all of WebmIA was written by large language models**: its code, tests, skills and documents. Read
> [Why WebmIA](#why-webmia) before relying on any of it.

You write one sentence. The agent works out what you mean, plans and writes every page, designs it, builds
it in [Astro](https://astro.build), checks it in a real browser, and publishes it to Cloudflare or to your
hosting over SFTP once you approve, or leaves it packed for any other platform.

WebmIA is a base to build on: a new skill, check, host or country is one more piece beside the others. It is inspired by
[ForjIA](https://github.com/acpdk/forjia), which does the same for games.

WebmIA has four pillars, in this order, which are our goals rather than promises: **safe** for the visitor and the owner,
so that nothing goes online unverified or without approval, and it can be undone; **private and accessible** for anyone,
anywhere, with no cookies, no trackers and no country taken for granted; **honest**, with no invented facts and no claims about
checks that did not run; and **distinctive and light**, so that each site has its own idea and works on a modest phone.
What holds today is in the [guarantees](docs/guarantees.md), and every gap is listed as [known debt](docs/debt.md)
([vision](docs/FOUNDATIONS.md#vision)).

## Help in ten minutes

WebmIA is an open experiment: can language models make websites that hold up, and the tool that makes them? The best way
to find out is for people to try to break it.

- **Try it:** ask an agent for a website and [say what got in the way](https://github.com/acpdk/webmia/issues/new/choose).
- **Publish to a real host:** Cloudflare and SFTP have only run against stand-ins, and it is the first thing on the
  [roadmap](docs/roadmap.md).
- **Review and attack:** a page, a `site.yaml` or a server that gets past a [guarantee](docs/guarantees.md).
- **Check a country** that you know, with its official source.
- **Ask or propose:** [Discussions](https://github.com/acpdk/webmia/discussions).

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Principles

- **Only what was checked goes online.** `deploy` accepts the exact build that passed, shows its plan and waits for a yes.
- **A person decides, a model works.** What visitors see, money, law and publishing belong to the person.
- **No country, language or trade is assumed.** One strict baseline protects visitors everywhere.
- **No samples.** The skills carry no example site: a model copies them, and every site ends up alike.
- **Checked where it matters.** What reads data from outside is attacked with random input, and the code is broken on purpose
  to see whether the tests notice.
- **Solidity before features.** Every shortcut is recorded as known debt; critical entries are closed before new
  features are added, and the rest carry the stage of the roadmap that removes them.

The design starts in [docs/FOUNDATIONS.md](docs/FOUNDATIONS.md), with the
[architecture decisions](docs/architecture.md), the [known debt](docs/debt.md) and the [roadmap](docs/roadmap.md) in
their own files.

## Status

Version 0.1, the shortest complete path. What works:

| Part | What it does |
|---|---|
| Skills | `web-start`, `site-strategy`, `brand`, `honest-persuasion`, `search-and-answers`, `copywriting`, `art-direction`, `astro-build`, `privacy-legal`, `verify`, `deploy` |
| Checks | Structure, links, accessibility (axe), privacy, security, weight, numbers nobody confirmed, covered or crossed text at seven widths, large holes, sliders at both ends, pages made as every model makes them, a first screen that does not say what, where and what to do, what search engines are told, the name on every page, text that only a script writes, the decisions of each discipline, parts of the template left undesigned, pages with hardly any text, phone and desktop captures |
| Publishing | Preview, publish, check live and roll back on Cloudflare Workers and SFTP. A package ready to upload for Cloudflare, Netlify, Vercel, GitHub Pages, Firebase, Azure, Apache (cPanel, Plesk), nginx and IIS |
| Law | One strict baseline for any country, plus the law, authority and duties of 68 countries, with sources. `verify` refuses a privacy page that does not say where to complain. Not legal advice |

What does not exist yet: shops, user accounts, contact forms, analytics, blogs, and uploading by itself
to platforms other than Cloudflare and SFTP. **Publishing to a real Cloudflare account has not been tested yet**, only against a stand-in
and Cloudflare's local server. See the
[known debt](docs/debt.md) and the [roadmap](docs/roadmap.md) for what comes next.

## Why WebmIA

WebmIA is a personal project. Along the way it shows how far language models can go with a real website, and with the
software that makes it.

- **The code and the skills are written mostly by LLMs**, through pull requests, and nobody has read every line by hand.
- **Every pull request is reviewed** before it merges, and the debt it adds is fixed or recorded
  ([quality and verification](docs/FOUNDATIONS.md#quality-and-verification)).
- **Tools check what review cannot.** Every change goes through tests against hostile servers and files, random input, a
  browser, and code broken on purpose. [What each tool covers](docs/FOUNDATIONS.md#what-each-tool-covers), and what it
  does not, is listed. They catch many mistakes, but not all.

What that means for you:

- **It has never had an external audit**, and what it knows about the law is not legal advice.
- **It has published to no real host yet.**
- **Its limits are public**: the [debt](docs/debt.md), and [how much it takes](docs/limits.md) of each thing.
- **Look at your site before you publish it.** The command stops what a machine can see; you answer for the rest.

Bug reports are welcome, especially security ones ([in private](SECURITY.md)). So is criticism of the sites it makes:
finding out where they fall short is part of the point.

## How it got here

WebmIA was built in public pull requests:

1. **The path** ([#3](https://github.com/acpdk/webmia/pull/3)): the command, the template and the first five skills, from an
   idea to a published site.
2. **Looks and life** ([#5](https://github.com/acpdk/webmia/pull/5) to [#8](https://github.com/acpdk/webmia/pull/8)):
   art direction, real-time scenes, copywriting, and a whole site from one sentence.
3. **Anywhere** ([#9](https://github.com/acpdk/webmia/pull/9)): packages for nine platforms and legal pages for 68 countries.
4. **Hardening** ([#10](https://github.com/acpdk/webmia/pull/10) to [#12](https://github.com/acpdk/webmia/pull/12)): a review
   of all the code, and every promise, limit and rule tied to a check.
5. **Sites that differ and explain themselves** ([#13](https://github.com/acpdk/webmia/pull/13) and
   [#14](https://github.com/acpdk/webmia/pull/14)): structures drawn at random, and decisions that a site must show.

## Install and use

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

## Continuous integration

CI runs on GitHub-hosted runners, described in [docs/runner.md](docs/runner.md).

| Tier | When | What it runs |
|---|---|---|
| `ci-fast` | Every pull request | Without network: lint, the repository's own checks (guarantees, limits and source files tied to tests, documents, skills, workflows, packages) and the tests, random ones included. Then known vulnerabilities, the age of new packages, secrets and the sign-off of a person |
| `ci-full` | Every pull request and every night | A whole site in a browser, each limit doubled, coverage, the signature of each package, the workflows, and each changed line broken on purpose |
| `nightly` | Every night | Long random tests, and all the code broken on purpose |

Both `ci-fast` and `ci-full` must pass before a pull request is merged. GitHub's code scanning (CodeQL) and
[OpenSSF Scorecard](https://scorecard.dev) also look at the repository. Any run can be repeated on your computer:

```sh
npm ci --ignore-scripts && npm ci --prefix template --ignore-scripts
npm run ci:fast
npm run ci:full
npm run mutants:changed -- origin/main   # breaks each changed line on purpose
```

## Repository

```
bin/        the webmia command
src/        its code: verify/ has the checks, deploy/ the hosts
template/   the Astro project that webmia init copies
skills/     the skills
tests/      unit tests; fuzz/ has the random ones and e2e/ those in a browser
scripts/    the checks of the repository
docs/       design and guides
```

Further reading: [guarantees](docs/guarantees.md), [limits](docs/limits.md), [writing a skill](docs/skills.md),
[the site file](skills/web-start/references/site-file.md), [dependencies](docs/dependencies.md),
[checks](docs/runner.md) and [names and versions](docs/naming.md).

## License

[Apache License, Version 2.0](LICENSE). Anyone may use, change and redistribute WebmIA, in open or closed products, as long as
they keep the license and the [NOTICE](NOTICE) file, which names the author and the sponsors who make the project possible,
and mark the files they change. The license grants no rights to the name "WebmIA" (section 6).

The sites you make with WebmIA are yours. The packages it uses keep their own licenses, listed in
[docs/dependencies.md](docs/dependencies.md).
