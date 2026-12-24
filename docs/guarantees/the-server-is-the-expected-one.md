# The server is the expected one

Nothing is sent to a server whose key is not the expected one.

- Test: tests/sftp.test.js::sends nothing when the server's key is unknown or different
