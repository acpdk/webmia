---
name: brand
description: >
  Gives a WebmIA site a brand that holds together: what the business stands for in one sentence, how its
  name is written, a mark that works from a browser tab to a sign, a voice, and the few pieces repeated on
  every page. Use when a business has no logo or identity, when its pages look like different sites, or
  when the user asks for a logo, an identity or "more personality". Not for the look of
  each page (use art-direction) or for its texts (use copywriting).
---

# Brand

Decide what makes this business recognisable with its name covered, and make every page carry it. A
brand is few things, chosen once and repeated without exception. It is not a logo at the top.

## When to use

- After `site-strategy`, before `copywriting` and `art-direction`, which both start from it.
- Pages of one site look like several, or the site could belong to a competitor.

**Not this skill:** each page's composition (`art-direction`), its words (`copywriting`), registering a
name or a mark, which needs a professional.

## Inputs

- What exists: logo, sign, packaging, a printed menu, a uniform, the colours of the premises. What
  customers already recognise is kept.
- `site.yaml`: `site.title`, `design.idea`, `facts`.

## Decision points

Only when this skill is used alone; inside `web-start` the brief has settled them. Ask in the user's
language. In a run without questions, take the recommended option.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| You have a logo: do we keep it? | As it is, redrawn as SVG if it is only a photo (recommended) / the name written again with care | Something exists |
| What must nobody take you for? | Their answer; or the habit of the trade you would drop | Step 1, for a real business |

## Workflow

1. **One sentence.** What this business does differently, that a customer would notice and a competitor could not
   sign. It comes from a fact, not from a value: "honest" and "close to you" are not positions.
2. **Name.** How it is written always: capitals, spaces, the word of the trade after it or not. It is
   `site.title`, and appears the same in the header, the titles, the share picture and the legal pages.
3. **Mark.** One gesture of the subject, drawn so that it survives at 16 px in one ink: a cut, a seam, a stamp,
   a letter altered by the trade. It comes from the business's own objects, never the general symbol of its trade.
   Draw it as SVG paths in `public/favicon.svg` and as a component for the header.
4. **Signature.** Two pieces that the mark, the type and the idea share and that come back on every
   page: a way of cutting pictures, a line, a way of numbering, one colour with one job. Write
   what each is used for, and what it is never used for.
5. **Voice.** Give `copywriting` the three features and the words this business would never say. The small texts
   carry it most: the 404 page, a form's error, the answer after writing.
6. **Write it** at the top of `design.md`, in ten lines, under "Brand": sentence, name, mark, signature, voice.
   Record in `decisions.brand` of `site.yaml` the piece people will remember, the page and its words.

## Defaults

- One typeface for the name, one accent colour with one job, one mark: more is another brand.
- The brand is in every token: colours and typefaces live only in `src/styles/tokens.css`, so no page has its own.
- `share.jpg` is the brand at its smallest: name, mark and signature, readable the size of a thumb.
- An invented brand is searched for before it is used: another business of that trade with the name means another
  name. It is not a legal search, and the user is told so.

## Review gate

- `webmia verify` gives no `brand-mark`, `share-image`, `draft` or `decisions`.
- With the names covered, captures of two inner pages and of the 404 page are recognised as the same
  site, and not as a competitor's.
- `grep -rnE "#[0-9a-fA-F]{3,8}\b|font-family" src/styles --include=*.css` finds colours and typefaces only in `tokens.css`, or each exception has its
  reason in `design.md`.
- The mark, captured at 16 and 32 px on light and on dark, is still that gesture.

## Gotchas

- `brand-mark` → a page without the way home, often the 404 page or a home page whose name is a drawing → give
  the drawing's link the name of the site in `aria-label`.
- The mark is the initial in a circle or the symbol of the trade → anybody's → go back to an object of this
  business.
- The inner pages are quiet and could be anyone's → the signature stayed on the home page → each page uses one of
  its two pieces.
- Everything carries the mark → it becomes wallpaper → the signature leads, the mark signs.
- A colour is justified with "blue gives confidence" → there is no such rule → justify it with the subject, the
  contrast and what the competitors use.

## Resources

- The rest of the look is in `art-direction`, and its
  [type and colour](../art-direction/references/type-and-colour.md) says how a palette is made.
