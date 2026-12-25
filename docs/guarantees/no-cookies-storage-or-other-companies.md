# No cookies, storage or other companies

Part of the [guarantees](../guarantees.md).

A site that uses cookies, browser storage or other companies' servers does not pass.

The checks look for the known ways, in the pages, in the scripts and in a browser. Code written to hide
from them could still pass.

- Test: tests/e2e/site.test.js::the browser finds cookies, storage, blocked requests, overflow, contrast and script errors
- Test: tests/verify.test.js::finds every way to load from another server
- Test: tests/verify.test.js::finds styles that load from another server, and accepts the site's own
- Test: tests/verify.test.js::finds code that could follow a visitor
- Test: tests/verify.test.js::looks inside noscript, which visitors without scripts get
- Test: tests/fuzz/pages.test.js::something that loads from another server never passes, however the page writes it
