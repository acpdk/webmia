---
name: deploy
description: >
  Publishes a verified WebmIA site anywhere: uploads it to Cloudflare or to a host over SFTP, or leaves a
  package ready for Netlify, Vercel, GitHub Pages, Firebase, Azure, cPanel, nginx or IIS. Shows a preview
  and the plan, publishes after the user approves, checks the live site and goes back. Use when the user says "publish it",
  "put it online", "upload it to my hosting", "send me a preview link" or "undo the last version".
  Not for building or checking the site beforehand (use astro-build and verify).
---

# Deploy

Put the exact build that passed the checks online, prove that visitors get it, and know how to go
back. The live site changes only after the user approves the plan.

## When to use

- To show a preview, publish, check the live site or undo a publication.

**Not this skill:** building (`astro-build`), checks before uploading (`verify`), buying a domain.
WebmIA uploads by itself only to Cloudflare and over SFTP. For the rest it makes the package.

## Inputs

- A passing `.webmia/verify.json`; `deploy` in `site.yaml`.
- Access, which the user sets up on their computer. **Never ask for a password, token or key in the
  chat, and never write one in a file.** The commands are in
  [references/access.md](references/access.md).

## Decision points

Ask in the user's language.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| Publish this version at this address? | Yes / show me a preview first (recommended the first time) / no | *Always*, step 4, with the plan in plain words |
| The host already has files with these names: replace them? | Use an empty folder or subdomain (recommended) / replace them, with a backup | When the plan reports `conflicts` |
| Which platform? | The one they already use / Cloudflare (recommended without one) | `deploy.target` is `files` and they did not say it |
| The live check fails: go back? | Yes, to the version before (recommended if visitors are affected) / fix it now | Step 6 |

These steps change what the public sees, so a run without questions stops at the plan, unless the
user already asked in their own words to publish this site.

## Workflow

1. **Check access.** `webmia deploy check`. On SFTP the first time, it shows the server's
   fingerprint: the user compares it with the one their provider publishes before you write it in
   `host_key`.
2. **Preview.** `webmia build --preview`, `webmia verify --browser`, `webmia deploy preview --yes`.
   Previews ask search engines not to index them but anyone with the address can see them.
3. **Build for real.** `webmia build`, `webmia verify --browser`.
4. **Show the plan.** `webmia deploy publish` changes nothing. Tell the user the address, whether DNS
   changes, and what is replaced or removed. Wait for a yes.
5. **Publish.** `webmia deploy publish --yes`. Note the `version` or `release`.
6. **Check it live.** `webmia deploy verify`. A new domain can take a while to answer: wait and
   repeat before you call it a failure.
7. **If it fails**, `webmia deploy rollback` shows the plan and `--yes` applies it.
8. **Report** the address, what was checked and how to go back.

### By hand, on any platform

1. In `site.yaml`, `deploy: { target: files }`. Build and verify the real version.
2. `webmia pack <platform>`, or `all`. It leaves `release/<platform>/` and its `.zip`, with the pages and the
   settings that platform reads: headers, error page, final slash and cache. `upload` says what to do.
3. The user uploads it with their account. Give them the steps of their platform, from
   [references/platforms.md](references/platforms.md), one by one. If its program is installed and signed in
   on this computer, you may run it after they approve.
4. `webmia deploy verify`. To go back, they upload the package before, or use the platform's history: keep
   the `.zip` of each version online.

## Defaults

- Preview before the first publication, and always when `--adopt` is needed.
- SFTP keeps the last five backups in `state_path`, outside the public folder. Copies of files WebmIA did
  not write stay there for good; `edited_by_hand` in a rollback plan lists the ones it will copy.

## Review gate

- `webmia deploy verify` exits with 0 for the public address, after publishing.
- The user approved this plan, in words, before `--yes`.

## Gotchas

- `deploy rollback --preview` is only for SFTP → on Cloudflare a preview never touches the live site →
  leave it, or upload another.
- Cloudflare's preview fails for a name that was never published → a Worker may need a first
  deployment before it accepts versions → show screenshots, publish with approval, and use previews
  from then on.
- `custom_domain: true` fails → the domain is not managed in that Cloudflare account → the user adds
  it there, or uses SFTP.
- "The domain is already in use" on Cloudflare → something answers there today, perhaps the user's shop or
  mail page → ask, keep the records it lists, and add `--adopt` only if they want it replaced: a rollback
  changes the Worker's version, never the domain.
- `live-https` on Cloudflare → the zone does not send visitors to HTTPS by itself → the user turns on
  "Always Use HTTPS" in SSL/TLS, Edge Certificates. It is no reason to go back.
- "The records are about another folder" on SFTP → two sites share `state_path`, or the site moved → give
  this one a `state_path` of its own.
- The live headers are missing on SFTP → the host ignores `.htaccess` (nginx, for example) → ask the
  provider to add the headers in that file; the check will keep failing until then.
- `live-headers` on GitHub Pages → it does not let a site send headers; the policy goes inside each page and
  the rest is lost → tell the user, or choose another platform.
- The site has no styles on GitHub Pages → the address has a folder, `<user>.github.io/<repository>/` → use
  a domain or a repository called `<user>.github.io`.
- `.htaccess` did not arrive → file managers hide names with a dot → show hidden files, or extract the
  `.zip` on the server.
- "The last change was interrupted" → the site may mix two versions → `webmia deploy rollback`, then
  publish again.
- The server's key changed → the host moved, or someone is in the middle → stop until the provider
  confirms the new fingerprint.

## Resources

- [references/platforms.md](references/platforms.md): steps for each platform. Read to upload by hand.
- [references/access.md](references/access.md): how the user gives access to each host. Read at
  step 1.
