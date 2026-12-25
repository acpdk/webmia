# No covered text

Part of the [guarantees](../guarantees.md).

Text under a picture, a decoration or another text is found at seven widths, from 320 to 2560 px, and again with the
controls of the page at both ends.

- Test: tests/e2e/layout.test.js::finds text under a drawing, an image or a decoration, at every width
- Test: tests/e2e/layout.test.js::finds text that is covered only between a phone and a desktop
- Test: tests/e2e/layout.test.js::a bar fixed to the screen does not cover what scrolls behind it, but a drawing still does
- Test: tests/e2e/shape.test.js::finds a text over another, and accepts neighbours, tight lines, letters as picture and bars
- Test: tests/e2e/shape.test.js::looks at the page again with its controls at both ends, and captures it
