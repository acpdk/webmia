---
name: web-start
description: >
  Starts a new website from a first idea and leads it to a published site: asks the few questions
  that matter, writes site.yaml, creates the project and hands each stage to the right skill. Use
  when the user says "make me a website", "I need a landing page", "a site for my business" or
  arrives with only an idea, or when a WebmIA site exists and the next step is unclear. Not for
  changing an existing page (use astro-build) or uploading a finished site (use deploy).
---

# Web start

Turn an idea into a valid `site.yaml`, a project that builds, and a clear next step. The site file
is the contract every other skill reads: what is not in it gets invented twice.

## When to use

- The user wants a website and there is no `site.yaml` yet.
- There is a `site.yaml` and you need to know which stage comes next.

**Not this skill:** deciding pages and messages in depth (`site-strategy`), writing pages
(`astro-build`), checks (`verify`), uploading (`deploy`). Shops with payments, user accounts and
content managers are outside WebmIA today: say so before starting.

## Inputs

- What the user already said, their current website and any texts, logo or photos they have.
- `webmia help`. If the command is missing: `npm install -g github:acpdk/webmia`. Never run
  `npx webmia`: that name on npm does not belong to this project.

## Decision points

Ask in the user's language, in one round, with the recommended option first. When the user asked
for the whole site without questions, take the recommended option and list your choices at the end.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| What should a visitor do? | Contact you (recommended for services) / visit you / read or download something | *Always*, step 1 |
| Where is the business, and in which countries are its customers? | The user's answer; there is no default | *Always*, step 1 |
| Where will it be published? | Cloudflare (recommended without a host: free plan, previews and rollback) / a host they already pay for, by SFTP | Step 1 |
| Which address will it have? | A domain they own (recommended) / the free `workers.dev` address | Step 1 |

Never guess the country from the language: Spanish, English, French or Arabic are spoken in many.

## Workflow

1. **Ask.** Only the table above and facts nobody can infer: business name, contact email, what is
   sold, and which photos they have. Do not ask about frameworks, folders or file formats.
2. **Plan.** Use `site-strategy` to fill in `strategy`, `pages` and `design`. Write in `facts` what the
   user told you, one fact per line and in their words, and show them the list: it is all the site may
   claim.
3. **Write the site file** outside the new folder, from the [example](references/site-file.md),
   which explains each field. Unknown facts stay as questions for the user, never as inventions.
4. **Create.** `webmia init <folder> --answers <file>`, then `npm ci` in the folder. The command
   refuses a folder with content.
5. **Give it a look** with `art-direction`: references, pictures and `design.md`. Then build the pages
   with `astro-build`.
6. **Check** with `verify`, first as a preview.
7. **Show it.** Use `deploy` for a preview address, or show the screenshots. Apply what the user
   asks and check again.
8. **Publish** with `deploy`, once the user has approved this version.

To resume, run `webmia validate` and look at what exists: pages with `[[PENDING` go to step 5, no
passing `.webmia/verify.json` to step 6, no preview seen by the user to step 7.

## Defaults

- Four to six pages, legal pages included. One main action, the same on every page.
- No cookies, no analytics, no content from other companies. It is faster, and the strictest
  privacy rules then ask for no consent banner.
- `legal.reviewed_by_professional: false` until the user says a professional reviewed the texts.

## Review gate

- `webmia validate` exits with 0.
- Every fact in `site.yaml` came from the user or is marked as pending; none is made up.
- The operator's country and the audience's countries were answered by the user.

## Gotchas

- "Unknown field" from `validate` → the file is strict so that typos do not pass → use the names in
  the reference.
- The address is not decided yet → `site.url` sets canonical links and the sitemap → use the
  intended one and change it before the production build.
- The user has a site on that host already → `deploy` will refuse to overwrite it → plan a preview
  first and read the `--adopt` notes in `deploy`.

## Resources

- [references/site-file.md](references/site-file.md): every field with an example. Read at step 3.
