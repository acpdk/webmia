# Guarantees

Each one is a sentence a test can prove. `scripts/check-repo.js` fails when a guarantee has no test,
when a named test does not exist, or when a `Not tested` line has no row in [debt.md](debt.md).

## G1. Only a build that passed every check in a browser can be uploaded

- Test: tests/deploy.test.js::nothing is published unless this exact build passed in a browser
- Test: tests/e2e/site.test.js::a new site passes as a preview with its texts pending, but not for production

## G2. Without --yes, no public site changes

- Test: tests/deploy.test.js::without --yes, publishing and rolling back only show the plan
- Test: tests/sftp.test.js::a plan changes nothing on the server

## G3. Over SFTP, a file WebmIA did not upload is never lost

- Test: tests/sftp.test.js::publishes, updates, removes only its own files and rolls back twice
- Test: tests/sftp.test.js::refuses to replace foreign files, and with adopt it can give them back

## G4. An upload cut at any step can be undone completely

- Test: tests/sftp.test.js::a cut in any step of an update can be undone

## G5. Nothing is sent to a server whose key is not the expected one

- Test: tests/sftp.test.js::sends nothing when the server's key is unknown or different

## G6. A tampered server cannot make WebmIA touch files outside the site's folder

- Test: tests/sftp-plan.test.js::a manifest cannot name files outside the site folder
- Test: tests/sftp.test.js::a tampered manifest stops the upload

## G7. A site that tracks its visitors does not pass

- Test: tests/e2e/site.test.js::the browser finds cookies, storage, blocked requests, overflow, contrast and script errors
- Test: tests/verify.test.js::finds every way to load from another server

## G8. Creating a site never writes into a folder with content

- Test: tests/cli.test.js::init creates every page, and never writes into a folder with content

## G9. Every command answers with one envelope and a documented exit code

- Test: tests/cli.test.js::every answer is one envelope with the same keys
- Test: tests/cli.test.js::bad input exits with 2
- Test: tests/cli.test.js::a missing program exits with 3

## G10. No country is assumed

- Test: tests/site-file.test.js::any country can be the operator or the audience

## G11. Publishing and going back work on a real Cloudflare account

- Not tested: needs an account and its owner's approval (D1)
