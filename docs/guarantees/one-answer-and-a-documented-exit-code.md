# One answer and a documented exit code

Part of the [guarantees](../guarantees.md).

Every command answers with one envelope and a documented exit code.

- Test: tests/cli.test.js::every answer is one envelope with the same keys
- Test: tests/sftp.test.js::a dropped connection prints nothing of its own
- Test: tests/cli.test.js::bad input exits with 2
- Test: tests/cli.test.js::a missing program exits with 3
- Test: tests/fuzz/cli.test.js::any arguments get one answer in JSON and a documented exit code, and write nothing
