# Names and versions

Part of the [foundations](FOUNDATIONS.md). How the parts of WebmIA are named and how each one is versioned. Most of it is
a rule for the first public release; what already exists is marked as such.

## One public number

`webmia --version` prints the version of `package.json`, which the plugin repeats in `.claude-plugin/plugin.json`:
`npm run check` fails when they differ. It is 0.1.0 while the first [stage](roadmap.md) is open, and nothing has been
released: what people install is the latest `main`.

- From 1.0.0 on, versions follow [SemVer](https://semver.org) over what an agent or a site relies on: the commands and
  their options, the fields of the answer, the exit codes and `site.yaml`.
- Before it, any of them may change. The pull request that does it says what an existing site must change.
- A release is a tag `vX.Y.Z` with its notes. The releases called `sources-<year>` are
  [copies of packages](dependencies.md#sources-archive), not versions of WebmIA.

## Answers of the command

Every command prints one object with `ok`, `summary`, `data`, `warnings` and `next`. The exit codes are 0 done, 1
failed, 2 bad input and 3 something is not installed. Fields are only added. `summary` is for a person: no program
should read it.

## Formats

Each format carries its own number, `version`, apart from the version of WebmIA. All are 1 today.

| Format | Where | Who reads it |
|---|---|---|
| The site file | `site.yaml` | People, agents and every command |
| Record of what is published | On an SFTP server, in `state_path` | The next upload |
| Record of a backup | Beside each backup on the server | `deploy rollback` |

An unknown field or number is refused, never guessed. A change that an older version would misread takes a new number.
From 1.0.0 on, the command also reads the number before it, so a site made today can still be published and rolled back
after an update. The records in `.webmia/`, in the site's folder, have no number: they last until the next build.

## Parts of the project

| Name | What it is |
|---|---|
| base | The command, the template and the skills of this repository |
| skill | A folder of `skills/` that teaches one craft, named with lowercase words and hyphens, after what it does |
| command | A word after `webmia`, or two for `deploy` |
| rule | What a check looks for. Its name is what the report prints, such as `page-weight`, and says what is wrong or missing |
| guarantee | A sentence with its tests, in [guarantees](guarantees.md) |
| limit | The most that WebmIA takes of something, in [limits](limits.md) |
| debt | What is missing or a shortcut, `D` and a number that is never used again, in [known debt](debt.md) |
| stage | A part of the [roadmap](roadmap.md) with its own exit |
| host | A place that WebmIA publishes to by itself, `cloudflare` or `sftp` |
| platform | A place that it prepares a package for |

`webmia` on the npm registry is not ours. Until that is solved, the only way to install it is from this repository.
