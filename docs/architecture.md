# Architecture decisions

Part of the [foundations](FOUNDATIONS.md).

## Skills for the craft, a command for the rest

A model is good at words, ideas and pictures, and unreliable at remembering a rule or saying what it did not do. So the
skills say how to work, and the command does what must come out the same every time: checking, publishing and going
back. The agent cannot replace a check with an opinion, because publishing asks for the report that the check wrote.

## One source of truth

`site.yaml` is the only source of truth. `init` creates the project from it, `build` adds the headers,
`verify` compares the result with it, and `deploy` reads the target from it.

Its rules are in `src/site-file.js`, and [the site file](../skills/web-start/references/site-file.md) explains them to an agent.

## Modules

| Module | Knows about |
|---|---|
| `business.js`, `draw.js`, `paths.js`, `headers.js`, `legal/`, `verify/document.js`, `verify/rules.js`, `verify/site-rules.js`, `verify/facts.js`, `verify/findable.js`, `deploy/sftp-plan.js`, `pack/platforms.js`, `pack/zip.js` | Data only |
| `site-file.js`, `build.js`, `init.js`, `pack/index.js`, `dist.js`, `verify/browser.js`, `verify/layout.js`, `verify/reading.js`, `verify/shape.js`, `verify/mould.js`, `verify/look.js`, `verify/first-sight.js`, `verify/live.js`, `verify/index.js`, `process.js`, `deadline.js`, `deploy/remote.js` | Files, browser, network, time |
| `deploy/index.js` | What is the same in every host: the plan, the approval and the gate |
| `deploy/cloudflare.js`, `deploy/sftp.js` | One host each, with the same six operations |
| `cli.js`, `envelope.js` | Arguments and answers |

Rules over data never touch files or the network, so they are tested with thousands of cases.

## One contract for every host

A host is one module with the same six operations: check, plan, preview, publish, plan of a rollback and rollback.
`deploy/index.js` does once, for all of them, what must never vary: it asks for the report of the exact build, shows the
plan, and stops there without `--yes`. A host cannot skip it. The platforms that WebmIA does not upload to are data:
`src/pack/platforms.js` turns the same security headers into the file that each one reads.

## Astro and static pages

A site is plain files. It has no server that can be attacked, costs nothing to serve at the usual hosts and can move to
another one in minutes. Astro writes pages without scripts unless one is asked for. What needs a server, such as a form,
waits until its abuse and its privacy are solved ([debt D8](debt.md)).

## Answers for a program

Every command prints one JSON object and never asks a question: an agent cannot answer a prompt, and must not guess an
approval. `next` says what to do, so the way through the tool does not depend on the model remembering it. The
[names and versions](naming.md) say what stays the same.

## Connections WebmIA makes

There are no others, and none sends usage data. The telemetry of Astro and Wrangler is turned off.

| When | With whom | Started by |
|---|---|---|
| Installing WebmIA, or the packages of a site | GitHub and the npm registry | The person or the agent, with npm |
| `webmia deploy` with Cloudflare | The npm registry, for the pinned Wrangler, and Cloudflare | `deploy`, and a change only with `--yes` |
| `webmia deploy` with SFTP | The server of `site.yaml`, after checking its key | `deploy`, and a change only with `--yes` |
| `webmia deploy verify` | The published site | `deploy verify` |

`verify --browser` opens the pages without network. `build` runs the site's own code, which could connect wherever it
wants: do not build a site you do not trust.

## Law

The laws that apply depend on where the operator is and whom the site addresses, so `site.yaml` asks
both and assumes neither. The command enforces what a machine can check in any country: no cookies, no
storage, nothing from other companies, and both legal pages linked everywhere, with the operator's name
and email and where to complain: the authority of each country, or a single one for the whole European
Economic Area. `webmia legal` lists the law, the deadline and the duties of
68 countries with their sources (`src/legal/countries.js`), and says which ones nobody has looked up. It
warns until a professional has reviewed the texts.
