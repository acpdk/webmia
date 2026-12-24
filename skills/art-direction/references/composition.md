# Compositions

Everything sits on the twelve columns of `.grid` and `.section`, in `src/styles/base.css`. Lines are
named `full`, `page` and `column`: `grid-column: column 1 / column 8` covers the first seven columns,
and `full-start / column 7` leaves the page by the edge. What is not on the grid, such as a header, lines
up with it through `padding-inline: var(--page-edge)`, only on something as wide as the page: inside a grid
its percentages measure the column. If every scene goes to the edges of the screen, set
`--page-edge: var(--page-margin)` for the header and the footer too, or they stay behind on a wide screen.

These are pieces to use inside the structure of the hand, for what it leaves open and for the other pages. A home page is not
a pile of them. Choose by content. Never use the same one twice in a row, nor more than twice in the site: count them in
`design.md`. Change at least one of these from scene
to scene: side of the weight, scale of the main thing, background, density.

| Composition | Good for | Turns bad when |
|---|---|---|
| **Filled screen**: a picture to the edges, few words in its quiet area | An opening that shows a place, one pause in the middle | The words need a veil to be read |
| **Uneven halves**: picture in 7 columns that leaves by one edge, words in 4 | A service, a person | The halves are equal, or alternate left and right down the page |
| **Overlap**: a second picture, a figure or a card crosses the edge of the first | Depth, a detail with its context | It covers a face or a word |
| **Letters as picture**: one or two words from edge to edge, cropped or behind a cut-out | A name, a price, a phone | Several scenes do it |
| **Fixed picture, moving words**: `position: sticky` picture, steps pass beside it | A process, a recipe | There are fewer than three steps |
| **Uneven mosaic**: cells whose size says their importance | Several facts of different weight | All cells weigh the same: that is a row of cards |
| **Reel**: pictures that leave the screen, with `scroll-snap-type: x proximity` | Work done, varieties | It hides what people must see |
| **Rich table**: real rows with large figures, generous height and a state on hover | Prices, dates, sizes | It is squeezed into cards |
| **Quote alone**: one real sentence, large, with its author | Proof | Nobody said it |
| **Closing scene**: picture or colour, the action again, the contact, the map as a link | A page that ends in a decision | It is the end of every page, or repeats what the page already said |

## Bases

Uneven halves, with the picture leaving by the edge:

```css
.halves { row-gap: var(--space-4); align-items: end; }
@media (width >= 60rem) {
  .halves > figure { grid-column: full-start / column 8; }
  .halves > .words { grid-column: column 9 / page-end; }
}
```

Overlap that keeps the reading order in the HTML:

```css
.overlap > img { width: 100%; }
@media (width >= 60rem) {
  .overlap > * { grid-row: 1; }
  .overlap > .wide { grid-column: column 1 / column 10; }
  .overlap > .detail { grid-column: column 8 / page-end; align-self: end; margin-bottom: -4rem; box-shadow: var(--shadow-high); }
}
```

Filled screen that never hides the start of the next scene. It is a `.grid`, not a `.section`, whose
padding would leave a band around the picture. The picture is out of the flow, so it cannot stretch the row,
and it is as tall as the words when they are taller. With `<picture>`, place the `<picture>`:

```css
.opening { position: relative; min-height: clamp(34rem, 88svh, 56vw); align-items: end; }
.opening > :is(img, picture) { position: absolute; inset: 0; grid-area: 1 / full; }
.opening > img, .opening > picture > img { width: 100%; height: 100%; object-fit: cover; object-position: 30% 50%; }
.opening > .words { position: relative; grid-area: 1 / column 1 / auto / column 8; padding-block: var(--space-5); }
```

`object-position` keeps the subject and the quiet area in the crop: set it for this picture, and look at
1440 by 450, 960 by 900 and 2560 by 1300 px, where the crop changes most: at 960 the words of eight columns reach
the middle of the picture, so the subject starts beyond it. A header that lies over the picture reserves
its height in the padding of the words.

On a phone, more than two lines over the picture end on its subject: give the picture 60 % of the height
and let its lowest colour go on below, under the words.

A picture with `mask` or `transform` is a layer of its own, and covers what follows it in the grid: give the
words `position: relative`. A child with `position: absolute` is placed from the padding, not from its row.

**Holes** are the commonest fault of a finished page: two things side by side, one much shorter, and half a screen of
nothing under it. It happens beside a list, a story, a form or a set of steps. Before writing the CSS, compare the
heights with the real words: over half a screen of difference, make the short one `sticky`, choose a taller crop, bring the
next piece up beside it, or put them one below the other. A figure or a short heading alone never holds a column. `verify` warns with
`empty-area`.

Steps beside a fixed picture. One picture that changes, not one per step: a column of phones or cards with two lines
beside each leaves most of the screen empty. The last step ends where the picture ends:

```css
@media (width >= 60rem) {
  .steps > figure { grid-column: column 1 / column 7; position: sticky; top: 7rem; align-self: start; }
  .steps > ol { grid-column: column 8 / page-end; }
  .steps li:not(:last-child) { min-height: 45vh; }
}
```

Letters as picture: mark them `aria-hidden="true"`, and write the same words as normal text in the
scene. The check for covered text skips the hidden ones.

## Rhythm

- Space separates: little inside a group, two or three times more between groups, `--space-6` between
  scenes. Equal gaps everywhere are what make a page look like a document.
- Vary the height of the scenes: one tall, one short, one dense.
- Join scenes: a picture that enters the next one, a background that ends halfway, a line that goes on.
- On a phone, recompose: another crop, another order, pictures to the edges. Stacking the desktop's
  columns is not a phone design.
