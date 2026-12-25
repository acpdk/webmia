# The same security headers everywhere

Part of the [guarantees](../guarantees.md).

Every package asks for the same security headers, but GitHub Pages, which cannot, carries part of the policy in each page.

- Test: tests/pack.test.js::every platform but GitHub Pages is told to send every security header and to cache assets
- Test: tests/pack.test.js::on GitHub Pages each page carries the policy, and the domain is only named when it is their own
