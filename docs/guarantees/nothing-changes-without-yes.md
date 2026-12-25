# Nothing changes without yes

Part of the [guarantees](../guarantees.md).

Without --yes, no public site changes.

- Test: tests/deploy.test.js::without --yes, publishing and rolling back only show the plan
- Test: tests/sftp.test.js::a plan changes nothing on the server
- Test: tests/deploy.test.js::a preview rollback never touches the live site
