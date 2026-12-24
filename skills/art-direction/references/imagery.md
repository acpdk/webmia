# Pictures

Last verified: 2026-12-22.

In a test with the same page and only the main picture changed, a real photo of the owner earned the
most trust (46 %), a generic picture less (33 %) and no picture the least (21 %) [1]. It covered two
trades and one country, so read it as a direction, not as a figure to quote.

The hand says the **kind** of picture; this page says how to get it. Things on a table seen from a corner, with a soft light at one side, is
what every render ends up being when nobody decides: make it only if the hand asks for one object.

## Where to get them, in this order

1. **The user's own.** Ask for originals, not the ones sent by a chat app, which shrinks them. If there
   are none, send the shot list below.
2. **Licensed photos**, for places, materials, textures and moods. Never let them pass as the user's
   team, premises, work or product. Read the licence of each source and note it: Unsplash's, for one,
   allows free commercial use without credit [2]; public-domain and CC0 collections of museums suit
   materials and history. Search for the concrete thing and the light (the
   gesture, the tool, where the light comes from), not the name of the trade.
3. **Renders** of a real object or a place. Never people as portraits or as a team: they look like dolls. See
   [below](#renders). Tell the user that they show an object like theirs, not theirs.
   When people are what is sold (portraits, weddings, hairdressing), show the place, the tools and what is left
   after them, mark on the shot list the pictures that only the user can give, and say it in your summary.
4. **Generated images**, for mood and material only, if the user agrees. Never people, places, work or
   products that visitors would take for real. Look at hands, letters and repeated patterns at 100 %.
5. **Drawings**, when the hand asks for one. See [below](#drawn-by-code).

Do not download a picture from a search page or from another site: without a licence it is not usable.

## Shot list for a phone

Send it adapted to the business. Daylight from a window at one side, lamps off, lens wiped, no zoom,
no filters, both orientations.

1. The main thing, close, with nothing else around: it will open the site.
2. The same, in use, with hands.
3. The place, wide, from a corner, tidy.
4. The person who answers, working, looking at the task and not at the camera.
5. Two details of material: grain, steam, rust, thread.
6. The result: before and after from the same spot, if there is one.

## Treatment

- **A lead picture for each page,** unless the hand asks for small ones or none. The home page and every content page open with their own. If there are
  not enough, join pages: the same picture twice says that there was nothing to show.
- **Crop hard.** Closer than feels comfortable; let the subject leave the frame. Different crops for
  phone and desktop, with `<picture>` or `object-position`.
- **One family.** Same warmth, contrast and grain in all. Correct the files with `sharp`, which comes
  with Astro; a CSS filter costs work on every visit.
- **Mix distances:** one wide, one medium, one very close. Three alike read as a catalogue.
- **Look at skies and plain walls at 100 %** after compressing: bands and blocks appear there first.
- **Cut-outs** on a coloured surface give depth, if they cast a shadow that agrees with the light.
- **Text over a picture** needs a quiet area in it. Prefer choosing the crop; if not, a gradient in
  the picture's own dark colour, never a grey veil over it all.

## Renders

Blender runs without a screen or a graphics card, from Python: `uv venv --python 3.13` and
`uv pip install bpy` in a folder outside the site (about 430 MB). Use Cycles with its noise reduction, at about 30 samples with an adaptive threshold near 0.045: from half a
minute to two for most pictures and up to four for one of 2400 px, on four cores. Build one set of objects
and materials, and take every page's picture from it. Render while you write.

Those times are for four free cores. With less, or shared, begin at 12 to 16 samples and 1800 px, which noise
reduction leaves clean, and time the first one: a picture that goes over five minutes is too heavy a scene, not a
reason to wait. Set the view transform to `Khronos PBR Neutral`: the default one turns whites grey and
shifts the colours that must match the page.

1. **Compose around the words.** Leave the quiet area where the heading goes, and put the camera again
   for the phone: a second scene, not a crop.
2. **Model the defects too:** dents, uneven edges, folds, tiles that are not quite straight. Perfect
   shapes look like plastic.
3. **Materials with uneven shine:** noise in roughness and a slight relief in every one, worn edges
   where hands touch.
4. **One light with intention:** a large soft one at one side, a warmer narrow one that draws the edge,
   and a surface that receives the shadow. Metal and glazed tile need something to reflect.
   Inside a room, put a wide light at each window and raise the exposure, or it comes out as a cave.
5. **Lens** of 50 to 85 mm with little depth of field.
6. Try at a third of the size and half the samples, look, correct, and only then render the final one.
7. Render moving parts apart, with `film_transparent`, so that CSS can move them. A surface that only
   receives the shadow leaves a faint veil in the transparency: set to zero what is under 2 or 3 %.
8. Two boxes that share a face show black patches: separate them by a fraction of a millimetre. The grain of
   wood follows each piece, not the scene.
9. A sequence of about 30 frames, 1100 px wide in WebP, weighs some 600 KB.
10. Water and glass must let light through for shadow rays, or what is behind them turns black.

A render without texture and soft shadows looks older than no picture.

## Drawn by code

A line of ink, cut paper, two inks, an engraving, a plan or isometric blocks can be made with SVG, with Python or with Blender's lines, and
stand beside a photograph if they are made with the patience of one:

- **From something real.** Trace proportions from facts: the plan of a real kind of building, the parts of the real tool, the map
  data of a public source with its licence. Invented geometry is what looks like a diagram of nothing.
- **Many marks, none alike.** An engraving has hundreds of lines whose thickness follows the light. Cut paper has edges that
  waver, layers and one shadow. A print has grain and inks that do not quite meet. Generate them with a fixed seed.
- **One scale and one stroke** in all the site, and a level of detail that rewards coming close.
- **Isometric blocks** repeat a few pieces, and the drawing says a quantity or a place: a warehouse, a street, a day.
- **From a render to lines or inks.** Render once at 10 to 16 samples, with the passes of position, normal and shadow. Lines that follow position
  and thicken with the shadow make an engraving; two thresholds of light, each with its own screen of dots, make two inks. One to two minutes.
- A drawing in lines is saved without loss (WebP lossless or PNG with few colours) and shown with a plain `<img>`, with `width` and `height`: `<Image>` makes it
  heavier and blurs it.
- Heavy drawings are saved as pictures; what people press stays as SVG, with links that have names.
- Circles, rectangles and waves in flat colours are not illustration. Neither is a person made of ovals.

## Files

- Keep originals in `src/images/` and show them with Astro's `<Image>` or `<Picture>`, with `widths`
  and `sizes`, so that a phone never downloads the desktop's.
- With `<Picture>`, set `fallbackFormat="webp"`: the default for a PNG is a PNG of several megabytes.
- AVIF or WebP. Lead picture under about 250 KB at its largest (this project's limit warns at 300). `verify` stops a page that downloads
  more than 2 MB down to its end.
- The lead one: `loading="eager"` and `fetchpriority="high"`. The rest load late by default.
- `src/images/SOURCES.md`, one line per file: file, author, address, licence, date, and "to be
  replaced by the user's" when it stands in for a real one.

## Sources

1. BrightLocal, survey of consumers in the USA, published 2014 and revised 2021:
   https://www.brightlocal.com/research/images-inspire-trust-local-business-website/
2. Unsplash licence: https://unsplash.com/license
