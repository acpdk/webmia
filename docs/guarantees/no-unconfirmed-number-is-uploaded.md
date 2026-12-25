# No unconfirmed number is uploaded

Part of the [guarantees](../guarantees.md).

A site whose text has a number that `site.yaml` does not confirm cannot be uploaded.

- Test: tests/verify.test.js::finds numbers that nobody confirmed, in what is read and in what is heard
- Test: tests/verify.test.js::accepts confirmed numbers, the owner's phone and the number of a step
- Test: tests/verify.test.js::finds invented numbers in buttons, options, shared cards and false steps
