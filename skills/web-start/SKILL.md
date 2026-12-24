---
name: web-start
description: >
  Turns one sentence into a complete website: understands what the user means, completes what they did
  not say, writes site.yaml, creates the project and leads it to a finished site, real or an example.
  Use when the user says "make me a website", "a landing page for my business", "a template for
  this trade" or arrives with only an idea, or when a WebmIA site exists and the next step is unclear. Not for
  changing an existing page (use astro-build) or uploading a finished site (use deploy).
---

# Web start

Turn a sentence into a complete site: understood, planned, written, designed, built and checked. A small
request does not mean a small site. The site file is the contract every other skill reads: what is not
in it gets invented twice.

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

Ask in the user's language, in one round of three questions at most, with the recommended option first and
what you will do if they do not answer. For an example site, or when the user wants the result at once,
ask nothing: decide, and list your choices at the end. The questions of the other skills are for when each one is used
alone: here the brief settles them, which pictures to use included.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| Where is the business, and in which countries are its customers? | The user's answer; there is no default | It is a real business and the country is not in what they said or have online |
| Which email or telephone do customers use? | The user's answer | It is a real business and it is not in what they said or have online |
| Is this how you see it? | Your brief, with what you assumed (recommended) / what they correct | *Always* for a real business, step 1; go on while they answer |
| Where will it be published? | Cloudflare (recommended without a host: free plan, previews and rollback) / a host they already pay for, by SFTP / any other platform, with a package ready to upload | Step 8, unless they said it |

Never guess the country of a real business from the language: Spanish, English, French or Arabic are
spoken in many.

## Workflow

1. **Understand.** Follow [references/brief.md](references/brief.md): read what the sentence means, decide
   if it is a real business or an example, complete the rest and show the brief in one message. Do not
   ask about style, frameworks, folders or file formats.
2. **Plan.** Use `site-strategy` to fill in `strategy`, `pages` and `design`; `brand` for the name, the mark and what repeats; `honest-persuasion` for
   the doubts and where each is resolved; and `search-and-answers` for `business` and the titles. Write in `facts` what the
   user told you, one fact per line and in their words, and show them the list: it is all the site may
   claim. For `content: example`, write there the business you invented. Then **draw** its structure: `webmia draw`, and take
   one hand as `art-direction` says. Its structure goes in `design.structure`, and the heading, the plan of the page and the pictures follow it.
3. **Write the site file** outside the new folder, from the [reference](references/site-file.md),
   which explains each field. Of a real
   business, what nobody knows is left out, never invented.
   `decisions` holds one of psychology, search, answers, brand, colour and layout, each with its page and the words that prove it.
   Write what you intend now and correct it when the pages exist: `verify` looks for those words.
4. **Create.** `webmia init <folder> --answers <file>`, then `npm ci` in the folder. The command
   refuses a folder with content.
5. **Write it** with `copywriting`: the voice, the home page in that structure and the skeleton of the others, in `copy.md`. Then **give it a look** with
   `art-direction`: references, pictures and `design.md`. Then build **all** the pages with `astro-build`, and
   the legal ones with `privacy-legal`.
6. **Check** with `verify`, first as a preview.
7. **Show it.** Use `deploy` for a preview address, or show the screenshots, with the six decisions in a line each: `webmia verify` returns them in
   `data.decisions`. Apply what the user
   asks and check again.
8. **Publish** with `deploy`, once the user has approved this version.

To resume, run `webmia validate` and look at what exists: pages with `[[PENDING` go to step 5, no
passing `.webmia/verify.json` to step 6, no preview seen by the user to step 7.

## Defaults

- The pages its kind needs, normally five to nine plus the legal ones, all finished. Who asks for a landing page or for a single page gets
  one, long and complete, plus the legal ones. One main action, the
  same on every page.
- No cookies, no analytics, no content from other companies. It is faster, and the strictest
  privacy rules then ask for no consent banner.
- `legal.reviewed_by_professional: false` until the user says a professional reviewed the texts.

## Review gate

- `webmia validate` exits with 0.
- With `content: real`, every fact in `site.yaml` came from the user or from what they already publish, and
  so did the countries. With `content: example`, no review, prize or certificate is invented.
- Every page of `site.yaml` is written, designed and passes `webmia verify --browser` without warnings of
  `thin-page`, `usual-page`, `first-sight`, `no-way-on`, `brand-mark`, `business-data`, `unseen-data`, `result-words`, `scripted-text`, `decisions`, `share-image`, `image-weight`, `empty-area`, `late-heading`, `broken-label` or `busy-background`, or each one left has its reason in `design.md`.

## Gotchas

- Only the home page is good → the effort went there → an inner page gets its own opening, picture and
  composition, and its captures are looked at too.
- An example becomes a real business → change `content` to `real`, and replace every fact, contact and
  picture: what stays would be a lie.
- "Unknown field" from `validate` → the file is strict so that typos do not pass → use the names in
  the reference.
- The address is not decided yet → `site.url` sets canonical links and the sitemap → use the
  intended one and change it before the production build.
- The user has a site on that host already → `deploy` will refuse to overwrite it → plan a preview
  first and read the `--adopt` notes in `deploy`.

## Resources

- [references/brief.md](references/brief.md): how to read a short request. Read at step 1.
- [references/site-file.md](references/site-file.md): every field with an example. Read at step 3.
