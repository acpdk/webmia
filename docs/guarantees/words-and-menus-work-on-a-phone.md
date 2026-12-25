# Words and menus work on a phone

Part of the [guarantees](../guarantees.md).

Words over a picture that cannot be read, and a menu that nobody can open on a phone, block publishing.

- Test: tests/e2e/layout.test.js::finds words that a picture behind makes hard to read, and accepts a quiet part
- Test: tests/e2e/layout.test.js::finds a header that loses its links on a phone, unless a button opens them
