# Contributing

Thanks for helping. WebmIA is skills (Markdown for language models) plus a small Node.js command.

## Set up

```sh
git clone https://github.com/acpdk/webmia && cd webmia
npm ci && npm ci --prefix template --ignore-scripts
npm run ci:fast
```

`npm run ci:full` also builds a site and opens it in Chromium: install it with
`npx playwright-core install chromium` or set `WEBMIA_CHROMIUM`.

## Rules

- One goal per pull request, with its tests and documentation. A bug fix brings the test that failed.
- Skills follow [docs/AUTHORING.md](docs/AUTHORING.md).
- Plain JavaScript modules, short functions, no shell. A command prints one envelope and never asks.
- Anything that changes a public site shows its plan first and needs `--yes`.
- Data from outside (`site.yaml`, built pages, answers from a server) is checked where it enters.
- Nothing may assume a country, a language or a direction of writing.
- A new dependency starts as an issue. It must be at least 7 days old and is pinned.
- New debt goes in [docs/debt.md](docs/debt.md). A new promise goes in
  [docs/guarantees.md](docs/guarantees.md) with its test.
- Use [Conventional Commits](https://www.conventionalcommits.org), in English. No personal data.

Pull requests are squash-merged. [docs/ci.md](docs/ci.md) explains every check and how `main` is protected.

## A person signs off every commit

Using an LLM is expected here, not a problem. Say in the description which parts it wrote. But a person
always answers for the change: you have read it, you understand it, and you may submit it under the
project's license. You state this with the
[Developer Certificate of Origin](https://developercertificate.org/): every commit ends with a
`Signed-off-by` line with your name and the same address as the commit's author.

```sh
git commit -s                     # adds: Signed-off-by: Your Name <you@example.org>
git rebase --signoff origin/main  # signs off commits you already made
```

A sign-off from the address of a bot or a coding assistant does not count. In the project's own pull
requests, `ci-fast` checks that at least one commit carries a person's sign-off.

## How contributions are triaged

Within about 15 minutes, a pull request from outside the project is closed automatically, with a comment
that says why, when:

- its "What and why" section is missing or shorter than 40 characters;
- it changes more than 500 lines or 50 files, or has more than 250 commits;
- a commit is not signed off by its author, merges included;
- it changes what decides how the code is checked, built or which packages it trusts: `.github/`,
  `.claude/`, `.claude-plugin/`, `CLAUDE.md`, `scripts/`, any `package.json`, lock file, `.npmrc`,
  `.nvmrc` or `.gitattributes`, the settings of biome, gitleaks and zizmor, `docs/FOUNDATIONS.md` and
  `docs/guarantees.md`. Open an issue instead.

Drafts are checked once they are marked ready. The rest go to the maintainer, who decides. Changes
without tests, outside the roadmap or that add nothing are closed with a short note.

By contributing you agree that your work is released under the [Apache License, Version 2.0](LICENSE).
