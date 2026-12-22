# Security

## Reporting

Report a vulnerability privately through GitHub's "Report a vulnerability" on this repository. Do not
open a public issue. Expect a first answer within 7 days.

Scope: the latest `main`. WebmIA has had no external security audit. Its security model is in
[docs/FOUNDATIONS.md](docs/FOUNDATIONS.md).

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
