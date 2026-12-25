# Nothing is taken over

Part of the [guarantees](../guarantees.md).

Publishing never takes over what another site or person has there without `--adopt`.

- Test: tests/deploy.test.js::a domain in use is not taken over unless it is adopted
- Test: tests/sftp.test.js::refuses to replace foreign files, and with adopt it can give them back
- Test: tests/sftp.test.js::two sites that share a state folder, or a site that moves, never touch each other's files
