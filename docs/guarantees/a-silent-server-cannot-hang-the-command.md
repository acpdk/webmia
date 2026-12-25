# A silent server cannot hang the command

Part of the [guarantees](../guarantees.md).

A server that stops answering cannot hang the command.

- Test: tests/sftp.test.js::a server that stops answering ends in an error
- Test: tests/sftp.test.js::a server that accepts the login and then goes silent ends in an error
- Test: tests/limits.test.js::a live page is read up to 5 MB, and one without end is left
- Test: tests/fuzz/live.test.js::whatever a server answers becomes problems, never a crash or a pass
