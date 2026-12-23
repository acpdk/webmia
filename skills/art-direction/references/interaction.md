# Interaction

Last verified: 2026-12-22. "Common practice" marks advice without a source.

A page people remember lets them do something that belongs to its subject: turn the
thing, compare before and after, go through a day or a place. Decide this together with the composition, not
after it.

## Choose the signature

Write in `design.md`, before any code: **what people do, what changes, and what they understand
because of it.** If the third part is empty, it is decoration: choose another.

| What the visitor wants to know | Signature | Built with |
|---|---|---|
| What is it like from every side? | It turns with a slider or with the scroll | `stage` with Three.js, or `frames` with a slider or the scroll |
| What is inside, how does it work? | It opens or comes apart with the scroll, and each part is named | `frames`, or `stage` |
| What difference does it make? | Before and after with a slider | `range` and `clip-path` |
| What would mine be like? | Colour, size or parts to choose, and the picture and the price answer | Radio buttons, `stage` or pictures |
| How much, how long, how many? | A calculator whose result is drawn, not only written | Fields and `<output>` |
| What is a day, a season, a trip there like? | A line of time that changes light, picture and words | `range` |
| Which one is for me? | A list that filters and rearranges itself | `document.startViewTransition` |
| Who are they, what have they done? | A reel to drag, whose piece opens and becomes its own page | `scroll-snap`, `view-transition-name` |
| How does it feel? | Light, depth or material that answers the pointer | `pointer` |
| What does it sound like? | Something to play, with sound only after a press | Web Audio |

The parts are in `astro-build`, folder `parts/`, with their use written in each file.

One signature, and two or three small answers around it: a menu that opens with character, a row that
shows its picture, a form that confirms in the site's voice. Ten effects cancel each other.

## Choose a direction, and change it

Sites made one after another end up alike. Before deciding, look at the last sites made for this user,
or in this session, if there are any, and take a direction that differs in **three or more columns**. The directions
are starting points: the subject decides, and mixing two is fine.

| Direction | Composition | Type | Light and colour | Signature | Suits |
|---|---|---|---|---|---|
| **Object in space** | One object, alone, fills the screen; words around it | Precise sans, few sizes | Studio light, one material colour | Turn, open, configure | Product, hardware, craft |
| **Film** | Full pictures, slow, words over quiet areas | Wide or condensed, sparse | Natural light, graded alike | Scroll moves through a day or a place | Hotel, travel, food, cause |
| **Editorial** | Uneven columns, captions, large initial pictures | Serif with character, three text sizes | Paper and ink, one ink more | Pictures that open, notes in the margin | Magazine, studio, museum, winery |
| **Poster** | Letters are the picture, cut and overlapping | One display face, enormous | Two or three flat inks | Letters that react or rearrange | Event, festival, music, launch |
| **Tool** | The useful thing is the first screen, already working | Neutral, tabular figures | Quiet, colour only for data | Change a value, see it drawn | Calculator, software, service with a price |
| **Collage** | Cut-outs at different depths, crossing scenes | Mixed on purpose, by hand if licensed | Print colours, real shadows | Pieces to move, layers that part | Fashion, children, bar, culture |
| **World** | A scene to explore, with places that are pages | Friendly, few words | A light of its own, a time of day | Move about; a plain list goes to the same places | Game, brand, education |
| **Archive** | A dense grid or index of real pieces | Small, exact, one large size | Almost no colour: the pieces bring it | Filter, sort, preview on a row | Photographer, architect, shop, collection |
| **Swiss** | Strict grid, large margins, numbers and rules that inform | One grotesque, sharp jumps in size | White or one full colour | Exact transitions of the grid | Company, architecture, report |

Write the direction in `design.md`, and the three columns that change from the last site.

## Conditions for every interaction

- **It works without the pointer.** Everything done by dragging can also be done with single presses [1]
  and with the keyboard [2]. A real `<input type="range">`, button or link gives both for nothing.
- **It fits in one screen:** the control, what it changes and the words that explain it are seen together at
  1440 by 900 and at 360 by 740 px, and the control never covers what changes.
- **It shows that it can be used,** by its shape or by moving a little once: not with a sign that says
  "drag me".
- **It answers in the next frame,** and what follows is smooth. An action that takes longer than about
  200 ms to answer feels slow [3].
- **It works on a phone,** with a thumb, and never stops the page from scrolling. What only answers a
  mouse is an extra: no information depends on it.
- **The first picture is already the scene.** Words, picture and main action are there before any
  script. A scene in real time replaces its own picture once it is ready.
- **With less motion** what people move still answers, at once, and nothing moves by itself. A sequence
  is replaced by the picture that explains the most.
- **What moves by itself** stops within five seconds or has a visible way to stop it [4]. An object
  that moves with the scroll or with a slider needs none.
- **The canvas is `aria-hidden`,** and what it teaches is also in words beside it.

## Scenes in real time

- [Three.js](https://threejs.org), under the MIT licence, is the default for 3D. Import by name, only
  what is used. A scene with a soft environment light, one good material and one object gives more than
  ten objects with default materials.
- It loads with `import()` through `stage`, never from the page's first script. That file may weigh
  up to 200 KB compressed; one with lights, physical material and model loader measured 151 KB.
- Models go in `public/models/` as `.gltf` with its `.bin` and its textures **as separate files**. The
  security policy blocks textures inside a `.glb`, and the decoders of Draco, Meshopt and Basis, which
  need WebAssembly. Keep the model small: few polygons, and textures of 1024 px in WebP.
- Rendering beforehand is better when the object only turns or opens in one way: it looks better, and
  the phone does not suffer. All the frames count towards the page's limit of 2 MB: weigh a few before
  rendering the rest, and lower their number before their sharpness.
- `create` waits for the model before it returns the scene, or the picture goes too soon.
- Take the poster from the scene itself, at its first position, so that the change is not seen.

## Libraries

Start with what browsers already have: scroll timelines, view transitions, `Element.animate`,
`scroll-snap`, `popover`, `<dialog>`. Add a library when it saves more than it weighs, and load it with
`import()` too if it goes over 20 KB.

[GSAP](https://gsap.com) can be used at no charge in the user's site. Its licence forbids using it in
visual tools that compete with Webflow [5]: read it before putting it in anything but a site.

## What spoils it

- A loading screen, a counter to 100 or an "enter" button.
- Scroll taken over, a custom pointer, sound without asking.
- A 3D object that has nothing to do with the business: a floating blob, a glass knot, particles.
- The same tilt on every card.
- A signature so slow or hidden that the visitor leaves without the phone number.

## Sources

1. WCAG 2.2, 2.5.7 Dragging Movements: https://www.w3.org/TR/WCAG22/#dragging-movements
2. WCAG 2.2, 2.1.1 Keyboard: https://www.w3.org/TR/WCAG22/#keyboard
3. Interaction to Next Paint: https://web.dev/articles/inp
4. WCAG 2.2, 2.2.2 Pause, Stop, Hide: https://www.w3.org/TR/WCAG22/#pause-stop-hide
5. https://gsap.com/community/standard-license/
