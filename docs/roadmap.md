# Roadmap

Part of the [foundations](FOUNDATIONS.md).

The base is finished in stages, in this order. A stage is closed only when its exit is met and its closing checks are
done: the full review of the debt and the documents, and a review that tries to break `main`, made by a reviewer other
than the authors of the code, with its findings fixed ([quality and verification](FOUNDATIONS.md#quality-and-verification)).
Each exit is written when its stage starts. What does not block it moves to the next stage as a row of the
[known debt](debt.md).

## Done

- **Command**: `site.yaml` as the only source of truth, `init`, `build`, `verify`, `legal`, `pack`, `draw` and `deploy`,
  one JSON answer for each and documented exit codes.
- **Publishing**: preview, publish, check live and go back, on Cloudflare Workers and over SFTP with backups, only for the
  exact build that was checked. Packages for nine platforms.
- **Checks**: the files of the site and its pages in Chromium: structure, links, accessibility, privacy, security, weight,
  design faults, what search engines are told and the decisions of each discipline.
- **Skills**: eleven, from the first sentence to the published site.
- **Law**: one strict baseline for any country, and the rules of 68.
- **Verification**: random tests of all that reads outside data, code broken on purpose, limits doubled, and every
  guarantee, limit and source file tied to its tests.
- **Repository**: checks without network, packages archived and at least a week old, and a person who signs each change.

## Stage 1: the shortest complete path (now)

Publishing has run only against stand-ins ([D1 and D2](debt.md)), which is the critical debt.

**Exit**: a real site has been published, checked live and rolled back on Cloudflare and on a real SFTP host, and no row of
the debt is critical.

## Stage 2: quality, design and words

- Skills: `accessibility`, `performance`, `web-security`, `visual-review`, `forms`, `web-orchestrator`.
- More countries, and the rules of each trade (health, finance, food).
- FTPS, contact forms, an installer for other agents.
- Trial: a local business, a professional and a digital product, with and without the skills.

## Stage 3: more hosts and more languages

- Uploading by itself to Vercel and Netlify, and Windows.
- Skills: `multilingual`, `analytics`, `maintenance`, `domain-dns` and those the trials ask for.

## The base after stage 3

The first release, 1.0.0, from which the [names and versions](naming.md) are kept.

## On top of the base

Shops, user accounts, content managers, experiments and site migration.
