# Security

## Reporting

Almost all of WebmIA was written by language models, and it has had no external security audit. Reports are very
welcome: finding where the design or the code falls short is part of the point.

Report a vulnerability privately with
[Report a vulnerability](https://github.com/acpdk/webmia/security/advisories/new). Do not open a public issue for
something that could be exploited. It helps to say which commit you tried, how to reproduce it and what an
attacker gains.

## What to expect

This is a personal project, so there is no fixed time to answer. Reports are read and answered in the private
advisory. A problem that can be exploited stays private until its fix is merged; then the advisory is published,
with credit unless you prefer otherwise.

## Scope

Only the latest `main` is supported. Everything in the repository is in scope: the command, the template, the skills
and the workflows. What it promises to resist is in the
[security model](docs/FOUNDATIONS.md#security-model), and what is known to be missing in the [debt](docs/debt.md).

## What WebmIA does on your computer and your host

- `build` runs the site's own build, so it runs the code in that folder. Do not build a site you do
  not trust.
- `verify --browser` opens the pages in Chromium without network: nothing leaves your computer.
- `deploy` runs a pinned version of Wrangler through npm for Cloudflare, or connects over SFTP after
  checking the server's key. It uploads, replaces or deletes only with `--yes`.
- Over SFTP it backs up what it replaces, and removes only files it uploaded. Copies of files it did not
  write are never deleted.
- Passwords and tokens are read from the environment. They are never saved, printed or accepted as
  arguments.
- There is no telemetry.
