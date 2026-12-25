# No value becomes a command

Part of the [guarantees](../guarantees.md).

What comes from `site.yaml`, an argument or Cloudflare's answer cannot become a command or an option of another program.

- Test: tests/deploy.test.js::a rollback target must be a version id, never an option
- Test: tests/fuzz/cloudflare.test.js::whatever Wrangler answers gives versions to go back to, or an error that says so
- Test: tests/fuzz/site-file.test.js::a site file with random values in place of its own is sound or bad input
