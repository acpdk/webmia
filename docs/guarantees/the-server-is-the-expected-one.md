# The server is the expected one

Part of the [guarantees](../guarantees.md).

Nothing is sent to a server whose key is not the expected one.

- Test: tests/sftp.test.js::sends nothing when the server's key is unknown or different
