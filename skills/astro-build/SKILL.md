---
name: astro-build
description: >
  Builds and changes the pages of a WebmIA site in Astro: turns site.yaml into real layouts,
  design tokens, texts, images and fonts, within the security policy, weight budgets and
  accessibility rules that publishing requires. Use when the user asks to write, design, restyle
  or fix a page, add a section or an image, or replace the pending texts. Not for deciding which
  pages exist (use site-strategy), running the checks (use verify) or uploading (use deploy).
---

# Astro build

Turn `design.md` into finished pages at the level of current studio work, as static files that can be
read without JavaScript and become interactive with it. The template is a draft with nothing to keep in sight: header, footer and
styles are all to be designed.

## When to use

- After `webmia init`, to turn the template into the site.
- To change design, text, images or structure of an existing page.

**Not this skill:** how it should look (`art-direction`), pages and message (`site-strategy`), checks (`verify`), publishing (`deploy`).

## Inputs

- `design.md`, from `art-direction`. If it does not exist, go there first: a page built without it ends
  as headings and paragraphs on flat colours.
- `site.yaml`: `strategy`, `pages[].purpose`, `design` and `facts`.
- `copy.md`, from `copywriting`: the words of every page.
- The user's texts and logo, and the pictures in `src/images/`.
- `src/`: `styles/tokens.css` holds the design, `layouts/Base.astro` the head, `lib/site.ts` reads
  `site.yaml`.

## Decision points

Only when this skill is used alone; inside `web-start` the brief has settled them. Ask in the user's language. In a run without questions, take the recommended option.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| Does this home page look like you? | Go on with it (recommended if it passes the review gate) / change something specific | Step 3, with phone and desktop captures |
| A fact is missing: what do we do? | You send it (recommended) / remove that part | Step 5, for each fact only the user knows; add the answer to `facts` |

## Workflow

1. **Tokens.** Rewrite all of `src/styles/tokens.css` from `design.md` and delete `--draft`. Change
   `public/favicon.svg` to match.
2. **Frame.** Redesign `Header.astro` and `Footer.astro` for this site and delete `data-draft`. Their form is the "navigation"
   and the "ending" of the hand: the row at the top and the footer of the template are only a place to begin, and neither has to stay. Keep the
   links to the legal pages, `aria-current` and the labels. On a phone every page stays reachable: two or
   three links in a row, or a button with its name written that opens the menu, a `<nav popover id="menu">`
   with `<button popovertarget="menu">`, which needs no script.
   With class `site-header` on the header, `base.css` shows that menu in the row again from 48rem up. At 360 px the name and the button each hold in one line: shorten the label before
   breaking it. A bar that stays has a solid background from edge to edge; a floating one lets words peep around it.
3. **First screen, then look.** Start from the style frame of `design.md`, not again from nothing. Run `webmia build --preview`
   and `webmia verify --browser --page /`, open the captures at full size beside the references, and correct
   before going on. What does not hold up here will not improve below.
4. **The rest of the home page,** as its structure asks: build first what holds it together (the list, the band, the plan, the
   questions), with all its content in place, and then each part. If there is no such thing to build, the structure was lost: go back to `design.md`. Put page styles
   in `src/styles/<page>.css` and import them in the page. Look after each one, phone first,
   with `--page`. The check of the whole site comes before the look review and before publishing.
5. **Words and facts.** Replace every `[[PENDING: …]]`. State only what `facts` in `site.yaml` holds or
   the user has said: no "family-run", "certified", "since" or "hundreds of" that nobody told you. A
   number that is missing from `facts` blocks publishing; add it there only once it is confirmed.
6. **Interaction, states and motion** as `design.md` says. Build the signature interaction first, because
   it can change the layout. Copy the parts it needs from [parts/](parts/) to `src/parts/`, with
   `glide.ts`, which three of them use: `range` (a slider moves something, only if the hand or the subject asks for one), `pointer` (light and depth
   follow the mouse), `frames` (a sequence plays with the scroll or with a slider, and can melt from one picture to the next) and `stage` (a 3D scene in real time).
   A message that the page writes for the visitor can also be copied, with the address beside it as text
   that can be selected, and the telephone if there is one: many have no mail program set up.
   Try it with the keyboard, on a phone's width and with less motion.
7. **Other pages, all of them.** They share the frame and the type, not a shrunk copy of the home page: each
   has its opening, its picture and its composition. Look at the captures of each one. Legal pages
   follow `privacy-legal`. A page added or removed changes `site.yaml` too.
8. **Shared link.** Save `public/share.jpg`, 1200 by 630 px: the picture people see when they send the
   address. Capture a scene made for that size, with the name readable at the size of a thumb.
9. **Labels.** If the site's language is not in `src/lib/labels.ts`, add it.
10. **Look review.** Score it with `art-direction`'s [look review](../art-direction/references/look-review.md)
   and fix until it passes. Then `verify`.

## Defaults

- The page styles win over `base.css`, which is in a cascade layer: even a bare `a` or `p` of yours
  beats its classes. Name your own classes and leave bare elements alone.
- Text at 16 px or more, lines up to about 70 characters, line height near 1.5 (common practice).
- Text contrast of at least 4.5:1, or 3:1 for large text [1]. Targets of at least 24 by 24 px [2].
- Weight, compressed: page 40 KB, each script 20 KB, or 200 KB if only `import()` loads it, each
  stylesheet 20 KB. `verify` enforces them.
- Images in `src/images/`, as AVIF or WebP through Astro's `<Image>`, always with `width`, `height` and `alt`; `alt=""`
  only when the image adds nothing. Load the main one with `loading="eager"`.
- Fonts as WOFF2 files in `src/fonts/`, with their licence checked and `font-display: swap`. Never
  from a font service.
- Motion only inside `@media (prefers-reduced-motion: no-preference)`.
- One main action per page, from `strategy.primary_action`: where it is needed, not at the top, in the middle and at the end.

## Review gate

- No `[[PENDING` left: `grep -r "\[\[PENDING" src/pages` prints nothing.
- `webmia verify --browser` passes for the production build.
- The look review in `design.md` was made on the last build, has at least 16 of 20, or 15 if nobody else could look,
  and no zero.
- Every sentence that states something about the business has its entry in `facts`.

## Gotchas

- `draft` → a part of the template is still as it came → design it; deleting the mark without designing
  it is publishing the template.
- `first-screen` → the home page opens without a picture → go back to `art-direction`, step 3, or write in `design.structure` the structure that opens with something else.
- `usual-page` → the home page has the habits of a page made by default → rebuild it from the structure of its hand; taking two
  habits away to silence it changes nothing.
- `covered-text` → a picture or drawing lies over a word at that width → move it with `grid-column`, or
  give the text its own layer with `position: relative`.
- `covered-control` → a layer, often a transparent header, takes the press, or the button is left
  outside the screen → `pointer-events: none` on the layer, or another place for the button.
- `weak-contrast` or `busy-background` → the picture behind the words is too close to their colour, or too
  busy → another crop with a quiet area; then a gradient in the picture's own dark colour.
- `lost-menu` → the menu is hidden on a phone and nothing opens it → step 2.
- `crossed-text` → two texts share the same place → give each its own columns or row, or `position: relative` and a gap.
- `lost-picture` → a picture inside a grid or a box without height → give it a height or a ratio.
- `late-heading` → the picture before the heading fills a low screen → limit it with `svh`, or put the heading over it.
- `empty-area` → one column ends long before its neighbour → see Holes in `art-direction`'s
  [compositions](../art-direction/references/composition.md). Fix it, unless you can say what the space frames.
- `broken-label` → the name or a button of the header takes two lines → a shorter label or a smaller mark.
- "controls at the first position" or "last" → the fault shows only after moving a slider or choosing an option → check
  every position, not only the first.
- `split-word` → a large word does not fit its column → smaller letters, a wider column, or `&shy;` where the
  language allows it.
- `glued-link` → the space at the end of a line of code is lost before a tag → write `{" "}` there.
- `split-figure` → a figure and its unit are on two lines → a no-break space between them.
- `tight-letters` → large letters touch → spacing nearer to 0.
- `unconfirmed-number` on the numbers of steps → write them with a CSS counter.
- `unconfirmed-number` on the axis of a chart → start bars at zero, draw the axis inside an SVG with `aria-hidden="true"`, where
  marks with digits alone are not claims, keep each label under its
  own part at every width, and say what the chart shows in words.
- `inner-scroll` → a box scrolls instead of the page, and its lower part goes unchecked → let the page
  scroll.
- `page-weight` → pictures or films too large → smaller `sizes`, WebP or AVIF, shorter films.
- A phone number reads backwards in Arabic or Hebrew → wrap it: `<bdi dir="ltr">`.
- A style or script does nothing online → inline code is blocked by the security policy → move it to
  a file; use a class instead of `style="…"`.
- A page needs a script → use a plain `<script>` in the component, which the build turns into a file;
  `is:inline` leaves it in the page and the security policy blocks it.
- A 3D model appears without its textures → they are inside the file, and the policy blocks them →
  export `.gltf` with separate textures.
- A script goes over 20 KB → a library entered through a normal `import` → load it with `import()`, and
  with `import type` for its types.
- `overflow` → the element it names sticks out, often a decoration → `overflow: clip` on
  its container, not on `body`.
- Direction-dependent CSS breaks Arabic or Hebrew → use logical properties such as
  `margin-inline-start`.
- A map, video or form from another company → not supported: link to it instead, and use `mailto:` or
  `tel:` for contact.

## Resources

- [references/skill-sources.md](references/skill-sources.md): where the numbers come from. Read it to
  check or update one.
