# No foreign file is lost over SFTP

Part of the [guarantees](../guarantees.md).

Over SFTP, a file WebmIA did not upload is never lost.

- Test: tests/sftp.test.js::publishes, updates, removes only its own files and rolls back twice
- Test: tests/sftp.test.js::refuses to replace foreign files, and with adopt it can give them back
- Test: tests/sftp.test.js::the site that was there before is never pruned
- Test: tests/sftp.test.js::a rollback keeps a copy of what was edited by hand on the server
- Test: tests/sftp.test.js::a repeated rollback keeps the copies of every edit
- Test: tests/sftp.test.js::a foreign file that appears during the upload is not replaced
- Test: tests/sftp.test.js::a failed look-up is a failure, not a free place
- Test: tests/fuzz/sftp-plan.test.js::a plan accounts for every file once, and never touches a foreign one without --adopt
