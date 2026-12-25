# A cut can be put right

Part of the [guarantees](../guarantees.md).

An upload or a rollback cut at any step can be put right completely.

- Test: tests/sftp.test.js::a cut in any step of an update can be undone
- Test: tests/sftp.test.js::a cut in any step of a rollback can be finished, and never goes back too far
- Test: tests/sftp.test.js::a rollback refuses a backup that was changed or replaced by a link
- Test: tests/sftp.test.js::empty files, own or foreign, are published, replaced and given back
