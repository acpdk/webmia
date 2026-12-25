# Only a checked build is uploaded

Part of the [guarantees](../guarantees.md).

Only a build that passed every check in a browser can be uploaded.

- Test: tests/deploy.test.js::nothing is published unless this exact build passed in a browser
- Test: tests/deploy.test.js::a report made for another site.yaml does not count
- Test: tests/sftp.test.js::a file that changes in dist/ after its check is not uploaded
- Test: tests/verify.test.js::a page or script with a capital extension is refused, because it would go unchecked
- Test: tests/e2e/site.test.js::a new site passes as a preview with its texts pending, but not for production
