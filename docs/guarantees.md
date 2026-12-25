# Guarantees and their tests

Part of the [foundations](FOUNDATIONS.md). Each guarantee is a sentence that a test can prove, in a file of its own in
[`guarantees/`](guarantees/) named after its heading, with the tests that show it. `npm run check`, part of `ci-fast`,
finds the files by itself and fails when one is not in the table below, is not named after its heading or names no
test; when a named test does not exist; and when a threat of the [security model](FOUNDATIONS.md#security-model) links to
no guarantee. A new guarantee is a new file.

A test is named `path::title`: the file and the title of the test, unit, random or in a browser. What has no test starts
with `Not tested:` and names its row of the [known debt](debt.md). Where the tests run is in
[what each tool covers](FOUNDATIONS.md#what-each-tool-covers).

| About | Guarantees |
|---|---|
| Publishing | [Only a checked build is uploaded](guarantees/only-a-checked-build-is-uploaded.md) · [nothing changes without yes](guarantees/nothing-changes-without-yes.md) · [nothing is taken over](guarantees/nothing-is-taken-over.md) · [publishing works on a real Cloudflare account](guarantees/publishing-works-on-a-real-cloudflare-account.md) (not tested yet) |
| Your files | [No foreign file is lost over SFTP](guarantees/no-foreign-file-is-lost-over-sftp.md) · [a cut can be put right](guarantees/a-cut-can-be-put-right.md) · [no folder with content is written](guarantees/no-folder-with-content-is-written.md) |
| Security | [The server is the expected one](guarantees/the-server-is-the-expected-one.md) · [a tampered server stays outside](guarantees/a-tampered-server-stays-outside.md) · [secrets are not shown or handed on](guarantees/secrets-are-not-shown-or-handed-on.md) · [no value becomes a command](guarantees/no-value-becomes-a-command.md) · [the same security headers everywhere](guarantees/the-same-security-headers-everywhere.md) |
| Privacy | [No cookies, storage or other companies](guarantees/no-cookies-storage-or-other-companies.md) · [the legal pages name who answers](guarantees/the-legal-pages-name-who-answers.md) · [no country is assumed](guarantees/no-country-is-assumed.md) |
| Honesty | [No unconfirmed number is uploaded](guarantees/no-unconfirmed-number-is-uploaded.md) · [an invented business says so](guarantees/an-invented-business-says-so.md) · [what search engines are told is on the site](guarantees/what-search-engines-are-told-is-on-the-site.md) · [a decision is on the page that proves it](guarantees/a-decision-is-on-the-page-that-proves-it.md) |
| Design and access | [No covered text](guarantees/no-covered-text.md) · [words and menus work on a phone](guarantees/words-and-menus-work-on-a-phone.md) · [interactive parts work for everyone](guarantees/interactive-parts-work-for-everyone.md) · [the template's own look never goes online](guarantees/the-templates-own-look-never-goes-online.md) |
| The command | [One answer and a documented exit code](guarantees/one-answer-and-a-documented-exit-code.md) · [a silent server cannot hang the command](guarantees/a-silent-server-cannot-hang-the-command.md) |
