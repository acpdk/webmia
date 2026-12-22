# Motion

Last verified: 2026-12-22.

Motion explains or rewards; it never makes people wait. What people do themselves is in
[interaction.md](interaction.md). All of it goes inside
`@media (prefers-reduced-motion: no-preference)`, and the page is complete without it.

## States: always

Everything that can be pressed changes on hover, focus and press, in 120 to 200 ms (common practice).
The change says what it is: a row lights up and its figure grows, a picture gets closer inside its
frame, an underline draws itself. `base.css` brings states for links and buttons; design those of the
rest: rows, pictures, cards, menu, `summary`, fields.

```css
.piece { overflow: clip; }
@media (prefers-reduced-motion: no-preference) {
  .piece img { transition: scale var(--time-long) var(--ease-out); }
  .piece:is(:hover, :focus-within) img { scale: 1.04; }
}
```

## One main moment

Choose one, tied to the idea: a valve that closes as people scroll, a dough that rises, a cover that
opens. Build it well and leave the rest still. Every section fading up is the opposite.

**Tied to the scroll**, without JavaScript. Every current browser has it: Chrome and Edge 115, Safari 26
and Firefox 159 [1]. Older ones show the
still page. Look at two captures at different heights to see that it moves:

```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .valve {
      animation: close 1ms linear both; /* Firefox needs a duration */
      animation-timeline: view();       /* after the shorthand, or it is lost */
      animation-range: entry 60% exit 20%;
    }
  }
}
@keyframes close { to { rotate: 270deg; } }
```

**On arrival:** one sequence under about a second, only with `translate`, `scale`, `opacity` or
`clip-path`. The heading and the lead picture are visible from the first frame: hiding them delays what
people came for.

**Between pages:** `base.css` turns on the fade between pages, in every current browser since Firefox
162 [2]. The same `view-transition-name` on a picture in the list and in its page makes one become the
other. A name can appear only once per page.

## Limits

- What a page loads at once weighs at most 20 KB compressed per script. A 3D scene or a library comes
  later, with `import()`, and up to 200 KB: see [interaction.md](interaction.md).
- A film is short, silent, MP4 or WebM, with `muted`, `playsinline` and a `poster`.
- What moves by itself for more than five seconds beside other content needs a way to stop it [3].
- Nothing flashes more than three times a second [4].
- No custom pointer, no scroll taken over, no loading screen.

## Sources

1. https://infoq.com/news/2026/12/firefox-159-scroll-animations
2. https://web-platform-dx.github.io/web-features-explorer/features/cross-document-view-transitions
3. WCAG 2.2, 2.2.2 Pause, Stop, Hide: https://www.w3.org/TR/WCAG22/#pause-stop-hide
4. WCAG 2.2, 2.3.1 Three Flashes or Below Threshold:
   https://www.w3.org/TR/WCAG22/#three-flashes-or-below-threshold
