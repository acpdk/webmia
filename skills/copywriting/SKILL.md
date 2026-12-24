---
name: copywriting
description: >
  Writes and edits every word of a WebmIA site: headings, services, prices, stories, questions,
  buttons, titles for search, error page and picture descriptions, with a voice of its own and only
  facts from site.yaml. Use when a site needs its texts, when they sound generic, long, translated or
  written by a machine, or when the user says "write the texts", "it says nothing" or "change the
  tone". Not for deciding pages (use site-strategy), the look (use art-direction) or code (use
  astro-build).
---

# Copywriting

Write the site as the best person in that business would explain it to a customer they like. The words
come before the layout: a composition made for "Title" and two lines of filler breaks with real text.

## When to use

- After `site-strategy`, before the layout of each page.
- The texts exist and could belong to any competitor.
- A page, product or language is added.

**Not this skill:** pages and their order (`site-strategy`), look (`art-direction`), code
(`astro-build`), legal texts (`privacy-legal`).

## Inputs

- `site.yaml`: `strategy`, `pages[].purpose`, `facts`, `content`.
- The voice and the name from `brand`, and the table of doubts from `honest-persuasion`, if they were used.
- What customers say in their words: messages, reviews, questions. For an example site, imagine three of
  them, with name, situation and doubt.
- Texts the user already has. Keep what is good and theirs.

## Decision points

Only when this skill is used alone; inside `web-start` the brief has settled them. Ask in the user's language. In a run without questions, take the recommended option.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| Does this sound like you? | Go on (recommended if it passes the review gate) / more serious / more informal | Step 2, with the opening of the home page, for a real business |
| Informal or formal "you"? | What the trade uses with that public in that country (recommended) / the other | The language has both and the user has not used one |

## Workflow

1. **Voice.** In `copy.md`, in the site's folder, write: who speaks, to whom, three features of how they
   speak, five words they use, five they never would, and formal or informal "you".
2. **Opening of the home page.** Its form is the "heading" of the hand taken from `webmia draw`: a sign, a name, a figure, a
   question, an instruction, a caption, a list or a paragraph. Write ten of that form and choose the one a competitor could not sign; a sign or a name is one, so try ten ways of saying what surrounds it.
   What, for whom and where are in sight beside it. A heading that is clever before it is clear is the habit of a
   machine: no aphorisms, no wordplay with the trade, no "X that Y" in two halves.
3. **The skeleton of every page** in `copy.md`: its opening, whole, and the heading and the one thing each part has to
   say. The home page is written whole, in the form of its structure: a list is written as rows, a document as clauses, a board as today. The text of the other parts is written in the page itself,
   in the same voice, so that nothing is written twice. Follow
   [references/craft.md](references/craft.md). Each heading alone must tell the page to someone who only
   reads headings.
4. **Small texts**: buttons, form labels, empty and error states, the 404 page, `alt` texts, and `title` and
   `description` in `site.yaml`, one by one.
5. **Cut.** Remove a fifth. Then read it aloud: where you run out of breath or feel ashamed, rewrite.
6. **Check** with the list of the review gate, and pass `copy.md` to `art-direction` and `astro-build`.

Another language is written again from the voice and the facts, not translated line by line.

## Defaults

- The first screen of a phone, 360 px wide, holds by itself the trade, the place or for whom, and the action.
- One idea per paragraph, two to four lines on a phone. The important word goes first.
- The visitor is the subject: what they leave with, before what the business offers.
- Concrete before abstract: a figure, a name, a hour, a material. All from `facts`.
- Buttons say what happens: a verb and its result. The same action has the same words everywhere.
- `title`: what it is and where, up to 60 characters or so. `description`: what the visitor finds and why to
  enter. Neither repeats another page's.
- Numbers, dates, money and quotation marks as that country writes them.

## Review gate

- `copy.md` holds the voice, the whole home page, and the opening and headings of every other page but the legal ones, and was written
  before the layout. Once the pages are built they are the ones that count: changes are not copied back.
- `webmia verify` gives no `thin-page`, `unconfirmed-number` or `placeholder`.
- A search in `copy.md` for the empty phrases of [references/craft.md](references/craft.md) finds none.
- With the name of the business covered, someone who did not write it says from the home page what it sells,
  to whom and where. With nobody to ask, answer using only the words of the first screen, and say that it was you.

## Gotchas

- It sounds correct and says nothing → adjectives doing the work of facts → change each adjective for what
  makes it true, or remove it.
- Every section has a heading, two lines and three points → the rhythm of a machine → let one be a single
  sentence, another a table, another a story.
- The Spanish, French or German sounds translated → it was thought in English → start again from what a
  person there would say, not from the sentence.
- There are not enough facts → padding does not help → write less, or ask for the one fact that would give
  most.
- Text does not fit the design → do not shrink the letters → rewrite, or change the composition.

## Resources

- [references/craft.md](references/craft.md): headings, stories, prices, doubts and phrases to avoid. Read
  at step 3.
