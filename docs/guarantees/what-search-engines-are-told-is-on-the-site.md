# What search engines are told is on the site

Part of the [guarantees](../guarantees.md).

A site whose data for search engines cannot be read, omits its kind of business or praises itself does not pass, and
one that tells them an address, an hour or a profile that no page shows gets a warning.

- Test: tests/findable.test.js::finds data for search engines that is broken, missing or praises itself
- Test: tests/findable.test.js::finds what search engines are told and no page shows
