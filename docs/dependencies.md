# Dependencies

Those used directly are pinned to an exact version, and the lock files pin the rest for whoever works on
the repository. `npm install -g` ignores lock files, so there the packages under them follow their own ranges.
`npm run age` fails when a package, direct or not, was published less
than 7 days before it is added, and `npm run check` when it does not come from the npm registry
or its license is not on the list of `scripts/check-dependencies.js`. It also fails when a package that runs something on
install is not on the list of `scripts/checks/packages.js`: there are three, and none needs to run.

| Package | License | Why |
|---|---|---|
| `yaml` | ISC | Reads `site.yaml`; Node.js has no YAML reader |
| `zod` | MIT | Checks `site.yaml` and the records kept on the server |
| `parse5` | MIT | Reads HTML the way browsers do; regular expressions miss cases |
| `playwright-core` | Apache-2.0 | Drives Chromium for the browser checks |
| `axe-core` | MPL-2.0 | Accessibility rules; used unmodified |
| `ssh2-sftp-client` (with `ssh2`) | Apache-2.0 (MIT) | SFTP; Node.js has none |
| `@biomejs/biome` (development) | MIT OR Apache-2.0 | Lint and format |
| `fast-check` (development) | MIT | Random cases, reduced to the smallest one that fails |
| `@stryker-mutator/core`, `@stryker-mutator/tap-runner` (development) | Apache-2.0 | Breaks the code on purpose to see whether a test notices. It brings some 200 packages, all from the npm registry and none installed with WebmIA; three are pinned to newer versions, see D31 in [debt.md](debt.md). One of them, `caniuse-lite`, is data under CC-BY-4.0 |

Run when needed, not installed: `wrangler` 4.173.1 (MIT OR Apache-2.0), to publish on Cloudflare.

The template depends on `astro`, `@astrojs/check` and `yaml`, plus `typescript` 6 and `@types/node` for its
type check, which does not support TypeScript 7 yet. `@types/node` stays on the oldest Node.js supported.
Astro's image tool (`sharp`) loads libvips, which is LGPL-3.0-or-later; it runs only on the computer that
builds the site. It overrides three packages of its SVG tool: see D9 in [debt.md](debt.md).

Written here instead of using a package: the upload plan with backups over SFTP, because the packages
found overwrite without one, and the static checks, which compare the pages with `site.yaml`.
