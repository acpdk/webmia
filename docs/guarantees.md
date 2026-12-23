# Guarantees

Each one is a sentence a test can prove. `scripts/check-repo.js` fails when a guarantee has no test,
when a named test does not exist, or when a `Not tested` line has no row in [debt.md](debt.md).

## G1. Only a build that passed every check in a browser can be uploaded

- Test: tests/deploy.test.js::nothing is published unless this exact build passed in a browser
- Test: tests/deploy.test.js::a report made for another site.yaml does not count
- Test: tests/sftp.test.js::a file that changes in dist/ after its check is not uploaded
- Test: tests/verify.test.js::a page or script with a capital extension is refused, because it would go unchecked
- Test: tests/e2e/site.test.js::a new site passes as a preview with its texts pending, but not for production

## G2. Without --yes, no public site changes

- Test: tests/deploy.test.js::without --yes, publishing and rolling back only show the plan
- Test: tests/sftp.test.js::a plan changes nothing on the server
- Test: tests/deploy.test.js::a preview rollback never touches the live site

## G3. Over SFTP, a file WebmIA did not upload is never lost

- Test: tests/sftp.test.js::publishes, updates, removes only its own files and rolls back twice
- Test: tests/sftp.test.js::refuses to replace foreign files, and with adopt it can give them back
- Test: tests/sftp.test.js::the site that was there before is never pruned
- Test: tests/sftp.test.js::a rollback keeps a copy of what was edited by hand on the server
- Test: tests/sftp.test.js::a repeated rollback keeps the copies of every edit
- Test: tests/sftp.test.js::a foreign file that appears during the upload is not replaced
- Test: tests/sftp.test.js::a failed look-up is a failure, not a free place

## G4. An upload or a rollback cut at any step can be put right completely

- Test: tests/sftp.test.js::a cut in any step of an update can be undone
- Test: tests/sftp.test.js::a cut in any step of a rollback can be finished, and never goes back too far
- Test: tests/sftp.test.js::a rollback refuses a backup that was changed or replaced by a link
- Test: tests/sftp.test.js::empty files, own or foreign, are published, replaced and given back

## G5. Nothing is sent to a server whose key is not the expected one

- Test: tests/sftp.test.js::sends nothing when the server's key is unknown or different

## G6. A tampered server cannot make WebmIA touch files outside the site's folder

- Test: tests/sftp-plan.test.js::a manifest cannot name files outside the site folder
- Test: tests/sftp.test.js::a tampered manifest stops the upload
- Test: tests/sftp.test.js::nothing is touched through a linked folder
- Test: tests/sftp.test.js::a link left at a temporary name is never followed

## G7. A site that uses cookies, browser storage or other companies' servers does not pass

The checks look for the known ways, in the pages, in the scripts and in a browser. Code written to hide
from them could still pass.

- Test: tests/e2e/site.test.js::the browser finds cookies, storage, blocked requests, overflow, contrast and script errors
- Test: tests/verify.test.js::finds every way to load from another server
- Test: tests/verify.test.js::finds styles that load from another server, and accepts the site's own
- Test: tests/verify.test.js::finds code that could follow a visitor
- Test: tests/verify.test.js::looks inside noscript, which visitors without scripts get

## G8. Creating a site never writes into a folder with content

- Test: tests/cli.test.js::init creates every page, and never writes into a folder with content

## G9. A server that stops answering cannot hang the command

- Test: tests/sftp.test.js::a server that stops answering ends in an error
- Test: tests/sftp.test.js::a server that accepts the login and then goes silent ends in an error

## G10. Every command answers with one envelope and a documented exit code

- Test: tests/cli.test.js::every answer is one envelope with the same keys
- Test: tests/sftp.test.js::a dropped connection prints nothing of its own
- Test: tests/cli.test.js::bad input exits with 2
- Test: tests/cli.test.js::a missing program exits with 3

## G11. No country is assumed

- Test: tests/site-file.test.js::any country can be the operator or the audience

## G12. Publishing and going back work on a real Cloudflare account

- Not tested: needs an account and its owner's approval (D1)

## G13. A site whose text has a number that `site.yaml` does not confirm cannot be uploaded

- Test: tests/verify.test.js::finds numbers that nobody confirmed, in what is read and in what is heard
- Test: tests/verify.test.js::accepts confirmed numbers, the owner's phone and the number of a step
- Test: tests/verify.test.js::finds invented numbers in buttons, options, shared cards and false steps

## G14. Text under a picture or a decoration is found at seven widths, from 320 to 2560 px

- Test: tests/e2e/layout.test.js::finds text under a drawing, an image or a decoration, at every width
- Test: tests/e2e/layout.test.js::finds text that is covered only between a phone and a desktop
- Test: tests/e2e/layout.test.js::a bar fixed to the screen does not cover what scrolls behind it, but a drawing still does

## G15. The template's own frame and colours never go online

- Test: tests/verify.test.js::the template's frame and tokens warn in a preview and block the real version

## G16. The interactive parts work with the keyboard, with less motion and when their scene fails

- Test: tests/e2e/parts.test.js::a range moves its scene with the keyboard, smoothly or at once
- Test: tests/e2e/parts.test.js::a sequence follows the scroll, and rests for people who asked for less motion
- Test: tests/e2e/parts.test.js::a slider plays a sequence, also for people who asked for less motion
- Test: tests/e2e/parts.test.js::a scene that does not arrive, or breaks, leaves the picture and says why
- Test: tests/e2e/parts.test.js::a scene waits for its model, and its clock stops for people who asked for less motion

## G17. A site about an invented business says so on every page

- Test: tests/verify.test.js::an example site says that it is one on every page

## G18. Every package asks for the same security headers, but GitHub Pages, which cannot, carries part of the policy in each page

- Test: tests/pack.test.js::every platform but GitHub Pages is told to send every security header and to cache assets
- Test: tests/pack.test.js::on GitHub Pages each page carries the policy, and the domain is only named when it is their own

## G19. The legal pages say who answers for the site and where to complain in each known country

- Test: tests/verify.test.js::the legal pages name the operator and, for each country, where to complain
- Test: tests/verify.test.js::one authority is enough for the European Economic Area, by its name or by its address
- Test: tests/verify.test.js::a name that several countries share needs its country, and typography does not matter
- Test: tests/legal.test.js::webmia legal lists each country once and says which ones nobody has looked up

## G20. Publishing never takes over what another site or person has there without `--adopt`

- Test: tests/deploy.test.js::a domain in use is not taken over unless it is adopted
- Test: tests/sftp.test.js::refuses to replace foreign files, and with adopt it can give them back
- Test: tests/sftp.test.js::two sites that share a state folder, or a site that moves, never touch each other's files

## G21. Words over a picture that cannot be read, and a menu that nobody can open on a phone, block publishing

- Test: tests/e2e/layout.test.js::finds words that a picture behind makes hard to read, and accepts a quiet part
- Test: tests/e2e/layout.test.js::finds a header that loses its links on a phone, unless a button opens them
