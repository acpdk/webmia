# A tampered server stays outside

Part of the [guarantees](../guarantees.md).

A tampered server cannot make WebmIA touch files outside the site's folder.

- Test: tests/sftp-plan.test.js::a manifest cannot name files outside the site folder
- Test: tests/sftp.test.js::a tampered manifest stops the upload
- Test: tests/sftp.test.js::nothing is touched through a linked folder
- Test: tests/sftp.test.js::a link left at a temporary name is never followed
- Test: tests/fuzz/sftp-plan.test.js::a record from the server is refused, or names only safe paths
- Test: tests/fuzz/site-file.test.js::a path that is accepted stays inside the folder it is joined to
