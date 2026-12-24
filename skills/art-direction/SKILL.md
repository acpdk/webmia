---
name: art-direction
description: >
  Gives a WebmIA site the look of current studio work before its pages are built: studies reference
  sites, gets real pictures, and plans composition, type, colour, depth and motion section by section
  in design.md. Use when a site needs its look decided or raised, or when the user says it looks
  dated, plain, empty, generic or like a template. Not for deciding pages and message (use
  site-strategy), writing the code (use astro-build) or running the checks (use verify).
---

# Art direction

Decide how the site looks, with the eye of a studio that would sign it. An idea is not enough: flat
bands of colour with a heading, a paragraph and a row each look twenty years old, however good the
idea behind them.

## When to use

- After `site-strategy`, before the first page is written.
- The user finds the site dated, plain, empty or generic.
- A finished page scores below the bar in the [look review](references/look-review.md).

**Not this skill:** message and pages (`site-strategy`), code (`astro-build`), checks (`verify`).

## Inputs

- `copy.md`, from `copywriting`: compose for the real words, not for "Title".
- What `brand` wrote at the top of `design.md`: the mark and the two pieces that come back on every page.
- `site.yaml`, with `strategy`, `pages`, `facts` and `design.idea`.
- Everything visual the user has: photos, logo, packaging, premises, a printed menu, a uniform.
- Sites the user likes. Ask for two or three, and what they like in each.

## Decision points

Only when this skill is used alone; inside `web-start` the brief has settled them. Ask in the user's language, recommended option first. In a run without questions, take the
recommended option and say so at the end.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| Which pictures can we use? | Your own photos, taken with my shot list if there are none (recommended) / licensed photos that do not claim to be you / rendered objects / drawings / only letters | *Always*, step 3 |

`design.imagery: type` is only for a user who asked for no pictures. It is never the way out of not
having any.

## Workflow

1. **Draw the structure.** Run `webmia draw` and take one hand, as [references/structures.md](references/structures.md)
   says. It comes before looking and before thinking of a look: the first idea of a model is the page every site has.
2. **Look at good work.** Open four to six current sites from Awwwards and siteInspire, as
   [references/galleries.md](references/galleries.md) says: the best of this trade and two of other
   trades with the right mood. Name each one: "a modern look" is not a reference. Capture them at 1440 and 360 px. For each, write one line on how
   it composes, what it shows, how its type behaves and what moves. Take principles, never a layout or
   an asset. If pages can be read but not opened in a browser, use the gallery's
   own pictures, and say in `design.md` which references were read and not seen. If no gallery can be reached,
   do not look for another way in: write that none was seen, and give the time to a third round of the style
   frame. Look for sites built like the hand, whatever their trade.
3. **Get the pictures,** of the kind the hand says. Follow [references/imagery.md](references/imagery.md) before any layout.
   Pictures decide the composition, so a layout made without them ends as text with holes. Aim for
   the pictures the structure needs on the home page, one of its own for each content page, and some details. Record each in
   `src/images/SOURCES.md`, and set `design.imagery`.
4. **Write `design.md`** in the site's folder, never in `public/`:
   - the hand, value by value, with what each becomes in this trade, and which one was changed and why;
   - the signature interaction, from [references/interaction.md](references/interaction.md);
   - the idea, and the references with what each one teaches;
   - colours with their job, from [references/type-and-colour.md](references/type-and-colour.md);
   - typefaces, six sizes and where each is used;
   - a storyboard: a drawing in text of the home page, whole, on a desktop and on a phone, showing how the structure holds all
     its content; and for the other pages each part with its content, its picture and its composition from
     [references/composition.md](references/composition.md). None serves more than twice in the site;
   - where light comes from and which things are in front of others;
   - motion: one main moment, and the states of every control, from
     [references/motion.md](references/motion.md);
   - header, footer and favicon, drawn for this site.
5. **Argue with the plan.** Cover the business's name: whose site is it? Cross out what any
   competitor could use, and what a model makes by default (see Defaults). If the home page can be told as "a
   heading and a picture, then a section, then another", the structure was lost on the way: go back to it.
6. **Style frame.** Build only the first screen, one inner section and the signature interaction in rough, with real pictures and words,
   at both widths. Put the captures beside the references and correct until they hold up. Do two
   rounds at least: the first one never does.
7. **Hand over** to `astro-build` with `design.md`. Come back for the look review before `verify`.

## Defaults

- The hand decides the shape of the home page, its length included. A short page that answers everything is finished. Two real facts
  shown large beat six vague paragraphs.
- The first screen is full of what its structure opens with: the tool working, the list with its facts, the words well
  set, or a picture. Never a heading on an empty background.
- At 1440 px everything uses the width: no column of text at the left with half a screen empty by
  accident. Emptiness is fine when it frames something.
- Boldness goes to one or two places. The rest is quiet, but composed: quiet is not unfinished.
- Avoid what gives a page away as made by default. The page: a bar that ends in a button and follows people down; heading,
  paragraph and button beside a picture; text and image in turns; a slider because something had to move; questions that unfold; a last
  scene that repeats the action; a dark footer under a light page. `verify` counts these and warns with `usual-page`. The look: flat full-width bands; three equal cards with
  icons; geometric SVG drawings in place of photos; a cream background with serif and terracotta;
  near-black with one acid colour; a purple gradient; a small label in capitals above every heading;
  one word of the heading in another colour; everything fading up as it appears.

## Review gate

- `design.md` exists, names the references seen or says that none could be, holds the hand, and the home page as built has the structure of the hand from its first screen to its
  last; no composition is used more than twice.
- `src/images/SOURCES.md` has a line, with licence, for every file in `src/images/`.
- `design.md` says what people do on the page, what changes and what they understand because of it.
- The style frame has captures at both widths, and its [look review](references/look-review.md) is
  written in `design.md` with at least 18 of 22, or 16 if nobody else could look, and no zero.

## Gotchas

- The user has no photos → the page becomes flat drawings → send the shot list; meanwhile use
  licensed photos or renders, and mark them to be replaced.
- The page looks fine as a thumbnail and poor at full size → judge it at 100 %, screen by screen.
- Everything is large → nothing leads → keep one dominant thing per screen and shrink the rest.
- It looks empty → more decoration does not help → give the scene a picture, a fact or a better
  crop, or join it with its neighbour.
- `usual-page`, or the site looks like the last one → the hand stayed in `design.md`, or only in the first screen → rebuild
  the home page from its structure, not its colours.
- The structure is there and people cannot find the price or the telephone → it became a game → the facts go in sight, in words, inside
  the same structure.
- A trend copied from a reference → it dates the site to that year → keep it only if the idea needs it.

## Resources

- [references/structures.md](references/structures.md): the hands of `webmia draw`, and sites built like each structure. Read at step 1.
- [references/galleries.md](references/galleries.md): where to look. Read at step 2.
- [references/imagery.md](references/imagery.md): getting, making and treating pictures. Read at step 3.
- [references/composition.md](references/composition.md): compositions with their CSS. Read at step 4.
- [references/type-and-colour.md](references/type-and-colour.md): sizes, spacing, palettes and depth.
  Read at step 4.
- [references/interaction.md](references/interaction.md): signature interactions and 3D. Read
  before step 4.
- [references/motion.md](references/motion.md): states, scroll and page changes. Read at step 4.
- [references/look-review.md](references/look-review.md): the score. Read at steps 6 and 7.
