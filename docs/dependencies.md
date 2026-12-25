# Dependencies

Part of the [foundations](FOUNDATIONS.md).

WebmIA uses proven code wherever it exists. Code of our own stays only where no package meets the rules below, or where
one would lower a pillar.

## Which package is accepted

A package must meet every rule. One that misses any is not used.

1. **Needed.** Node.js does not do it, and doing it here would be worse. One that is no longer imported fails
   `npm run check`.
2. **Maintained and in wide use**, by people who can be named. The project checks that it is the real package and not one
   with a similar name.
3. **An accepted license**, from the list of `scripts/check-dependencies.js`; an exception is for one package, with its reason.
4. **Seven days old** at least, itself and all it brings (`npm run age`), so that a hijacked version is usually withdrawn
   before it arrives. Dependabot waits fourteen.
5. **Pinned**: an exact version, from the npm registry, with its SHA-512 in the lock file and signed by the registry
   (`npm run signatures`).
6. **Silent when installed.** Packages are installed without running their scripts. The three that have one are listed in
   `scripts/checks/packages.js`, and none needs it.
7. **Up to date.** `npm run outdated` fails, each week, when one used directly is more than 30 days behind, and
   `npm run advisories` when any has a known vulnerability. A version held back says why below.

`npm install -g` ignores lock files, so there the packages under the ones we pin follow their own ranges.

## Building offline

A package runs its code on the machine that tests it, so a hostile one could send out what it finds. In CI, downloading and
running are separate steps: `npm ci --ignore-scripts` downloads and runs nothing, and then `.github/scripts/offline.sh` runs
the checks, the tests, the coverage, the random tests and the mutants with no network, no way to become administrator, no
local services in sight, none of the runner's variables and `.git` read-only. `.github/scripts/offline-test.sh`, a step of
`ci-fast`, checks this.

What it does not cover: a test can still print what it finds in the log, and write in the folder that later steps
read. The browser tests, which build a site and use local servers, run with the network.

## Sources archive

Every npm package that a lock file has named in any commit of `main` is kept outside git, so that old commits still
install if npm withdraws a version. On each change of a lock file in `main`, and every Monday, the `sources` workflow downloads the original
`.tgz` of each package not yet kept, checks it against the SHA-512 in the lock file and uploads it to the release
`sources-<year>` (then `sources-<year>-2` and so on, past GitHub's 1000 files a release). The lock file vouches for every
byte, so the archive needs no signature of its own. A run uploads at most 400, because GitHub limits them by the hour, and the
next one goes on. One that cannot be downloaded fails the run and stops no other. Each package keeps its own license, inside it. The libraries
under the LGPL are left out ([D18](debt.md)).

To install without npm's registry, at any commit, with [`gh`](https://cli.github.com) signed in:

```sh
git show origin/main:.github/scripts/sources.mjs > /tmp/sources.mjs
node /tmp/sources.mjs restore /tmp/packages   # downloads and checks what the lock files of this folder name
npm cache add /tmp/packages/*.tgz
npm ci --offline --ignore-scripts
npm ci --offline --ignore-scripts --prefix template
```

## Inventory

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
builds the site. It overrides three packages of its SVG tool: see [D9](debt.md).

## Kept as ours

| Part | Why |
|---|---|
| The upload plan with backups over SFTP | The packages found overwrite without a copy |
| The static checks | They compare the pages with `site.yaml`, which no package knows |
| The `.zip` of `webmia pack` | Node.js already compresses; what is left is a few fields of a fixed format, opened by other programs in the tests |
