---
name: site-strategy
description: >
  Decides what a website is for before anything is designed: audience, the one action that
  matters, which pages exist and why, the message of each page, the visual idea and the countries
  whose laws apply. Writes strategy, pages, design and legal in site.yaml. Use
  when the user asks what pages they need, what to say on the home page, or how to get more
  enquiries. Not for creating the project (use web-start) or writing the pages (use astro-build).
---

# Site strategy

Write the four blocks of `site.yaml` that decide whether a site works: `strategy`, `pages`,
`design` and `legal`. Every page earns its place by answering a question the visitor has.

## When to use

- A new site, between the first questions and the project.
- An existing site that people visit but that brings no enquiries.
- A new page, language or country is added.

**Not this skill:** the first conversation (`web-start`), the legal pages (`privacy-legal`), pages in
code (`astro-build`).

## Inputs

- The user's answers, and their real material: messages from customers, reviews, price lists,
  frequent questions, photos.
- `site.yaml`, if it exists.

## Decision points

Only when this skill is used alone; inside `web-start` the brief has settled them. Ask in the user's language, recommended option first. In a run without questions, take the
recommended option and record it in your final summary.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| Which visitor comes first? | The one who brings most of today's business (recommended) / the one they want more of | Step 1, if they named several |
| Which of these visual ideas is yours? | Three ideas taken from the business itself, each in one sentence | Step 4, *always* unless the user gave one |
| Show prices? | Yes, or "from" prices (recommended: hiding them is the visitor's first doubt) / no, explain how to get a quote | Step 3, for services |

## Workflow

1. **Visitor.** One sentence: who, in which situation, with which doubt. "Everyone" is not an
   audience.
2. **Goal and action.** One measurable goal and one action. Its label is a verb plus what happens,
   never "Submit" or "Learn more".
3. **Pages.** Start from the row of [references/site-types.md](references/site-types.md) for this kind of
   site. List the visitor's questions in the order they arise: what is this, is it for me, why
   trust you, how much, what do I do now. Group them into pages. Drop any page whose purpose
   repeats another's. For each page write a unique `title`, a `menu` label of one
   to three words if it goes in the menu, a `description` that says what the
   visitor finds, and its `purpose`: the question it answers and the facts that answer it.
4. **Visual idea.** Find something true of this business and no other: a gesture, a material, a
   tool, a place. Write it in `design.idea`. In `avoid`, list the looks this trade always uses and
   the ones a model produces by default (see Defaults).
5. **Proof.** `honest-persuasion` decides which doubt each one resolves. Collect real proof: names, figures, photos, certificates. No proof means saying less,
   never inventing it. Invented reviews, counters and "only 2 left" are not persuasion, and many
   countries punish them.
6. **Law.** Write in `legal` the operator's country and every country the business really addresses.
   `webmia legal` then lists what each one asks for; `privacy-legal` writes the pages.
7. **Validate.** `webmia validate`.

## Defaults

- One main action per page and at most one secondary link beside it (common practice).
- First screen: what it is, for whom, where, and the action. No slogan that would suit a
  competitor.
- Looks to avoid unless the idea demands them: purple-to-blue gradients, three identical cards with
  icons, cream background with serif and terracotta, a small uppercase label above each heading.

## Review gate

- `webmia validate` exits with 0.
- Swap the business name for a competitor's: if the home page message still fits, rewrite it.
- Every page answers a different question, and each leads to the main action.
- Every claim has a source the user gave, or the site says `content: example`.

## Gotchas

- The page list copies a competitor's menu → nobody asked those questions → start again from the
  visitor's doubts.
- "About us" is about the company → visitors read it to decide on trust → write it as proof.
- The audience is `worldwide` by reflex → it widens the legal duties → use the countries the
  business really serves.

## Resources

- [references/site-types.md](references/site-types.md): pages for each kind of site, and what each one answers. Read at step
  3.
