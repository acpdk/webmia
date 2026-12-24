# Interaction

Last verified: 2026-12-22. "Common practice" marks advice without a source.

A page people remember lets them do something that belongs to its subject. Decide it together with the structure, not
after it: in many structures it is the structure itself, and nothing has to be added.

## Choose the signature

Write in `design.md`, before any code: **what people do, what changes, and what they understand
because of it.** If the third part is empty, it is decoration: choose another.

Start from the "answer" of the hand. The table gives others for when it does not serve these visitors. A slider is one way
among many, and the one a model takes every time: use it only for something that really has every value in between.

| What the visitor wants to know | Signature | Built with |
|---|---|---|
| What is it like from every side? | It turns with a drag, with buttons or with the scroll | `stage` with Three.js, or `frames` |
| What is inside, how does it work? | It opens or comes apart with the scroll, and each part is named | `frames`, or `stage` |
| What difference does it make? | Before and after, held down or side by side | A button, `clip-path` |
| What would mine be like? | Colour, size or parts to choose, and the picture and the price answer | Radio buttons, `stage` or pictures |
| How much, how long, how many? | A calculator whose result is drawn, or a sentence with blanks to fill | Fields and `<output>` |
| What is a day, a season, a trip there like? | The real hour of now chooses the picture and the words, and people can go to another | Links, `Intl.DateTimeFormat` |
| Which one is for me? | Two or three questions, or a list that filters and rearranges itself | Radio buttons, `document.startViewTransition` |
| Where is each thing? | A plan whose places open | Links over an SVG, `<dialog>` |
| What is there that I did not expect? | Pieces to find over the site, and something in return | Buttons. It keeps nothing between visits |
| Who are they, what have they done? | A reel to drag, whose piece opens and becomes its own page | `scroll-snap`, `view-transition-name` |
| How does it feel? | Light, depth or material that answers the pointer | `pointer` |
| What does it sound like? | Something to play, with sound only after a press | Web Audio |

The parts are in `astro-build`, folder `parts/`, with their use written in each file.

One signature, and two or three small answers around it: a menu that opens with character, a row that
shows its picture, a form that confirms in the site's voice. Ten effects cancel each other.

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
