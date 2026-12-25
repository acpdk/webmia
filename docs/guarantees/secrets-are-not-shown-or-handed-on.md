# Secrets are not shown or handed on

Part of the [guarantees](../guarantees.md).

The password or key of the hosting never appears in an answer, and no other program receives it.

- Test: tests/sftp.test.js::the password never appears in an error
- Test: tests/deploy.test.js::no program receives the passwords of the hosting
