# Foundations

## What it is and for whom

WebmIA lets a person who does not program get a website that is well made and online, by talking to an
AI agent. The skills hold the craft; the command does what must not depend on a model's opinion.

## Pillars, in order

1. **Safe for the visitor and the owner.** Nothing goes online unverified or without approval, and
   everything can be undone.
2. **Private and accessible for anyone, anywhere.** The strict baseline is the default in every country.
3. **Honest.** No invented facts, unless the whole site says that it is an example. No manipulation, no claims
   about checks that did not run.
4. **Distinctive and light.** Each site has its own idea, looks like current studio work and works on a
   modest phone.

When two collide, the earlier one wins.

## How it fits together

`site.yaml` is the only source of truth. `init` creates the project from it, `build` adds the headers,
`verify` compares the result with it, and `deploy` reads the target from it.

| Module | Knows about |
|---|---|
| `site-file.js`, `paths.js`, `headers.js`, `legal/`, `verify/document.js`, `verify/rules.js`, `verify/site-rules.js`, `verify/facts.js`, `deploy/sftp-plan.js`, `pack/platforms.js`, `pack/zip.js` | Data only |
| `build.js`, `init.js`, `pack/index.js`, `dist.js`, `verify/browser.js`, `verify/layout.js`, `verify/reading.js`, `verify/look.js`, `verify/live.js`, `verify/index.js`, `process.js`, `deploy/remote.js` | Files, browser, network |
| `deploy/index.js` | What is the same in every host: the plan, the approval and the gate |
| `deploy/cloudflare.js`, `deploy/sftp.js` | One host each, with the same six operations |
| `cli.js`, `envelope.js` | Arguments and answers |

## Security model

| Threat | Defence |
|---|---|
| Publishing something other than what was checked | The report carries the hashes of `dist/` and `site.yaml`; any change cancels it. It protects from mistakes, not from an agent that forges the report |
| An agent publishes on its own | `publish`, `preview` and `rollback` only show a plan without `--yes`; the skill asks the person. An agent that ignores its skill could still pass `--yes` |
| A server that is not the user's | The SFTP host key must match `site.yaml`; there is no "accept any key" |
| A tampered server | Its records are validated; paths that leave the site's folder, also through a link, are refused, and so is a backup that is not what was saved. Every operation has a deadline |
| Losing the user's files | Foreign files are never replaced without `--adopt`. They, and files edited by hand on the server, are copied first, and those copies are never deleted |
| Leaking secrets | Read only from the environment; not saved or printed |
| Third-party code on the site | The security policy allows only the site's own files; `verify` refuses inline code, scripts with tracking functions, styles that load from other servers, and kinds of file a host could run |
| Command injection | Programs run without a shell, and values in arguments are validated |

Out of scope: a compromised computer, and the code of the site itself, which runs when it is built.

## Law

The laws that apply depend on where the operator is and whom the site addresses, so `site.yaml` asks
both and assumes neither. The command enforces what a machine can check in any country: no cookies, no
storage, nothing from other companies, and both legal pages linked everywhere, with the operator's name
and email and where to complain: the authority of each country, or a single one for the whole European
Economic Area. `webmia legal` lists the law, the deadline and the duties of
68 countries with their sources (`src/legal/countries.js`), and says which ones nobody has looked up. It
warns until a professional has reviewed the texts.
