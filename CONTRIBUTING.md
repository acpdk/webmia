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

Every pull request is audited by an agent that did not write it. Contributions made with a model are
welcome if a person has read and understood them. By contributing you agree to the project's license.
