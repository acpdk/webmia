# Interactive parts work for everyone

Part of the [guarantees](../guarantees.md).

The interactive parts work with the keyboard, with less motion and when their scene fails.

- Test: tests/e2e/parts.test.js::a range moves its scene with the keyboard, smoothly or at once
- Test: tests/e2e/parts.test.js::a sequence follows the scroll, and rests for people who asked for less motion
- Test: tests/e2e/parts.test.js::a slider plays a sequence, also for people who asked for less motion
- Test: tests/e2e/parts.test.js::a scene that does not arrive, or breaks, leaves the picture and says why
- Test: tests/e2e/parts.test.js::a scene waits for its model, and its clock stops for people who asked for less motion
