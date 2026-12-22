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

Replace the neutral template with the site's own design and finished texts, as static pages that
need no JavaScript to be read.

## When to use

- After `webmia init`, to turn the template into the site.
- To change design, text, images or structure of an existing page.

**Not this skill:** pages and message (`site-strategy`), checks (`verify`), publishing (`deploy`).

## Inputs

- `site.yaml`: `strategy`, `pages[].purpose` and above all `design`.
- The user's texts, logo and photos. Ask for real photos before drawing or generating anything.
- `src/`: `styles/tokens.css` holds the design, `layouts/Base.astro` the head, `lib/site.ts` reads
  `site.yaml`.

## Decision points

Ask in the user's language. In a run without questions, take the recommended option.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| Does this home page look like you? | Go on with it (recommended if it passes the review gate) / change something specific / try the second idea | Step 4, with phone and desktop captures |
| A fact is missing: what do we do? | You send it (recommended) / remove that part | Step 5, for each fact only the user knows |

## Workflow

1. **Tokens first.** Rewrite `src/styles/tokens.css` from `design.idea`: four to six colours with
   a job each, one or two typefaces, spacing, radius. Change `public/favicon.svg` to match.
2. **One signature.** Choose one element that carries the idea (a drawing, a type treatment, a way
   to order content) and keep the rest quiet.
3. **Home page.** Write its real text while designing: layout follows content. Put page styles in
   `src/styles/<page>.css` and import them in the page.
4. **Look.** `webmia build --preview`, `webmia verify --browser`, then open the screenshots in
   `.webmia/screenshots/`, phone first. Fix what you see before going on.
5. **Other pages and legal texts.** Replace every `[[PENDING: …]]`. Legal pages follow
   `site-strategy`'s legal baseline. A page added or removed changes `site.yaml` too.
6. **Labels.** If the site's language is not in `src/lib/labels.ts`, add it.
7. **Finish** with `verify`.

## Defaults

- Text at 16 px or more, lines up to about 70 characters, line height near 1.5 (common practice).
- Text contrast of at least 4.5:1, or 3:1 for large text [1]. Targets of at least 24 by 24 px [2].
- Weight, compressed: page 40 KB, each script 20 KB, each stylesheet 20 KB. `verify` enforces them.
- Images as AVIF or WebP through Astro's `<Image>`, always with `width`, `height` and `alt`; `alt=""`
  only when the image adds nothing. Load the main one with `loading="eager"`.
- Fonts as WOFF2 files in `src/fonts/`, with their licence checked and `font-display: swap`. Never
  from a font service.
- Motion only inside `@media (prefers-reduced-motion: no-preference)`.
- One main action per page, from `strategy.primary_action`.

## Review gate

- No `[[PENDING` left: `grep -r "\[\[PENDING" src/pages` prints nothing.
- `webmia verify --browser` passes for the production build.
- You looked at the phone and desktop captures of every page, and can say in one sentence how the
  idea shows. If the captures would suit another business, go back to step 1.

## Gotchas

- A style or script does nothing online → inline code is blocked by the security policy → move it to
  a file; use a class instead of `style="…"`.
- A page needs a script → use a plain `<script>` in the component, which the build turns into a file;
  `is:inline` leaves it in the page and the security policy blocks it.
- `verify` says the page is wider than the screen → a decoration sticks out → `overflow: clip` on
  its container, not on `body`.
- Direction-dependent CSS breaks Arabic or Hebrew → use logical properties such as
  `margin-inline-start`.
- A map, video or form from another company → not supported: link to it instead, and use `mailto:` or
  `tel:` for contact.

## Resources

- [references/skill-sources.md](references/skill-sources.md): where the numbers come from. Read it to
  check or update one.
