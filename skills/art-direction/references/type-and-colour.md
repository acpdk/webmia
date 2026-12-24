# Type, colour and depth

What has no source here is common practice.

## Type

- **Choose for the subject.** Look at the letters of its world: signs, packaging, instruments,
  textbooks. Compare five candidates with the site's real name and first sentence, as captures. The
  first family that comes to mind is the one every other site has.
- One family with real range (width, weight, optical size) or two that clearly differ. Check that it
  has every letter of the site's language.
- **Files:** Fontsource packages hold open fonts as WOFF2: `npm pack @fontsource-variable/<name>`, take
  the needed subset and `LICENSE` from the archive and leave the package out of the project. The name of each file says
  which axes it holds: take only those used, as each one adds weight. Two files
  at most for each script the site is written in: an Arabic or Hebrew subset often lacks the digits 0 to 9, which come in the Latin one. Set `size-adjust` on the fallback if the lines move when the font arrives.
- **Six sizes**, in `tokens.css`. The step between them is about 1.2 on a phone and 1.33 to 1.5 on a
  desktop. If the page only shows two sizes, the middle ones are missing: a lead paragraph, a figure,
  a caption.
- **The larger, the tighter:** line height near 1 and spacing between 0 and -0.03 em for display, 1.5 and
  0 for text. Wide or black faces, and large figures, start at 0: their letters touch first. Weight changes too: heavy at small sizes, often lighter at large ones. Arabic, Hebrew and
  the scripts of India keep spacing at 0 and need more line height: look at two
  lines of a heading together, because marks above and below the letters collide first.
- A face with one weight is set at that weight: `h1` and `h2` are bold by default, and the browser thickens the letters by itself.
- Details that show care: `font-variant-numeric: tabular-nums` in tables (look at them first: in some faces those figures are thinner), real quotation marks and
  dashes of the language, `text-wrap: balance` in headings, no heading that ends in one lone word.

## Colour

- Take it from the pictures and the material, not from a palette site: sample the lead photo.
- Work in `oklch()`: steps of the same colour change lightness and keep the hue, with a little less
  chroma at both ends.
- Proportion: one colour covers most, one supports, one appears only where people act. Greys carry a
  trace of the main hue.
- Surfaces change by small steps of lightness. One scene may invert to dark. A different saturated
  colour in every band is what flat pages of old did.

## Depth

- Choose where the light is and keep it. Shadows are two layers, one tight and one wide, tinted with
  the background's colour and never pure black.
- Few levels: page, raised, floating. Big things get large radii, small things small ones; inside a
  rounded box, the radius is the outer one minus the padding.
- Order is depth too: something passes in front of a picture, something goes behind a letter.
- Texture in small doses: grain of paper or metal from a real photo, as a small file that repeats.
- Glass, glow and blurred blobs only when the subject is made of light or glass.
