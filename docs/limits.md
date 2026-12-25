# Limits

Part of the [foundations](FOUNDATIONS.md).

What WebmIA takes at most of each thing, so that no input can make it work without end. Over a limit it
does not have to work, but it must fail cleanly: an error that says so, and nothing half done.

`npm run check` fails when a constant of `src/` whose name marks a limit (`MAX`, `LIMIT` or `KEPT`) is not in this
table, when one listed here does not exist, or when a named test does not exist. One without a test says
`Not tested` and the row of [debt.md](debt.md) that explains it. A limit under another name is added by hand to the
text below.

`npm run limits`, part of `ci-full`, checks that those tests see the limit being broken: in a copy of the code it doubles
each one in turn, and fails unless its tests then fail.

| Limit | Where | Value | Tests |
|---|---|---|---|
| `MAX_FILES` | `src/dist.js` | 5,000 files in a build | tests/limits.test.js::a build has up to 5,000 files |
| `MAX_OUTPUT` | `src/process.js` | The last 1,000,000 characters that a program prints | tests/limits.test.js::of what a program prints, the last million characters are kept |
| `MAX_RECORD_BYTES` | `src/deploy/sftp.js` | 5 MB for each record on the server | tests/sftp.test.js::a record on the server is read up to its limit, and no further |
| `KEPT_BACKUPS` | `src/deploy/sftp.js` | 5 backups, and all that hold something WebmIA did not write | tests/sftp.test.js::keeps the last five backups<br>tests/sftp.test.js::the site that was there before is never pruned |
| `MAX_FILES` | `src/pack/zip.js` | 65,534 files in a package | tests/limits.test.js::a .zip has up to 65,534 files |
| `MAX_BYTES` | `src/pack/zip.js` | 4 GB in a package | Not tested (D30) |
| `MAX_BYTES` | `src/verify/live.js` | 5 MB for each answer of the live site | tests/limits.test.js::a live page is read up to 5 MB, and one without end is left |
| `MAX_DEPTH` | `src/verify/document.js` | 512 elements inside each other | tests/fuzz/pages.test.js::a page nested without end is refused instead of exhausting the memory |
| `MAX_SCREENS` | `src/verify/browser.js` | 20 captures of each page and width | tests/e2e/layout.test.js::a page without end is captured only up to its limit |
| `PAGE_LIMIT` | `src/verify/browser.js` | 2 MB that a page downloads | tests/e2e/layout.test.js::finds a page that downloads too much, late pictures included |

## Without a constant

- Every text and list of `site.yaml` has its own, in `src/site-file.js`. `tests/limits.test.js` goes over
  each one, once and ten times.
- What a page may weigh is in `BUDGETS` of `src/verify/site-rules.js`, tested in `tests/verify.test.js`.
- How long each program, server and page may take is beside what waits for it
  ([a silent server cannot hang the command](guarantees/a-silent-server-cannot-hang-the-command.md)).
