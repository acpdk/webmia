---
name: privacy-legal
description: >
  Writes the legal pages of a website for the countries it serves, anywhere in the world: privacy
  policy, legal notice, and terms or accessibility statement when they apply. Uses the law, the
  authority and the duties that webmia legal lists for each country. Use when a site needs its privacy
  policy, legal notice, imprint or terms, or when a country is added. Not for deciding which countries
  the business serves (use site-strategy), or for giving legal advice.
---

# Legal pages

A visitor must find who answers for the site, what happens to their data and where to complain. The
laws of most countries ask for that, in different words. This is not legal advice: a professional
reviews the texts before a real business relies on them.

## When to use

- After the texts of the other pages, and before `verify`.
- A country, a form, a shop or a provider is added.

**Not this skill:** choosing the countries (`site-strategy`), the rest of the words (`copywriting`).

## Inputs

- `site.yaml`: `legal`, `site.owner` and `deploy.target`.
- The output of `webmia legal`.
- What the business does with the data it gets by email and telephone.

## Decision points

Ask only what is missing, all at once. In a run without questions, leave `[[PENDING: …]]`: it blocks
publishing on purpose. For `content: example`, invent the data and use reserved addresses.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| Address, register and tax number of whoever runs the site? | The user writes them (recommended) / not registered yet: say so | *Always*, for a real site |
| How long do you keep the messages people send? | As long as the matter lasts, plus the years your tax law asks for (recommended) / another period | Step 3 |
| Which provider keeps your email? | The user names it (recommended: nearly every law asks for it) | Step 3 |

## Workflow

1. **List.** Run `webmia legal`. For a country under `unknown`, follow
   [references/baseline.md](references/baseline.md).
2. **Choose the pages.** Privacy and legal notice always. Terms and accessibility only if
   [references/pages.md](references/pages.md) says they apply; add them to `site.yaml` first.
3. **Write the privacy page** section by section from the table of `pages.md`, in the language of the
   site and with the words its readers use. Say what this site really does: read the code and the
   provider's own policy for logs and countries. Short sentences; a table for data, reason and time.
4. **Write the legal notice** with what the operator's country asks for.
5. **Set the pages** in the design of the site: a readable column, headings, and an index if the page is
   longer than three screens.
6. **Check.** `webmia build` and `webmia verify --browser`: both pages must give the operator's name and
   email, and the privacy page the authority of each country, by name or by link. In the European Economic
   Area one is enough: the operator's, or that of any country addressed if the operator is outside.
7. **Tell the user** which countries were checked, what they still have to do outside the site
   (register, pay a fee, name a representative) and that a local professional must review it.

## Review gate

- `webmia verify --browser` reports no `legal-operator`, `legal-authority` or `placeholder`.
- Each sentence about data is true of this site: no "we may use cookies" when there are none.
- No law is quoted that does not apply, and none from memory: each comes from `webmia legal` or a source
  read today.
- `reviewed_by_professional` is `true` only if the user said it happened.

## Gotchas

- A policy copied from another site → it promises things nobody does → write from the table.
- The host is in another country → data leaves yours by being online → name the country.
- Only the GDPR is covered → the audience has other laws → one section with the rights of all, then one
  line for each country that differs.
- The email of the owner is personal → it goes online for ever → offer a business address.

## Resources

- [references/pages.md](references/pages.md): what each page says, and the words of some countries. Read
  at step 2.
- [references/baseline.md](references/baseline.md): which laws apply, tracking rules, and how to look up
  a country. Read at step 1 if one is unknown.
