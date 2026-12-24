# Known debt

What is missing, what is a shortcut and what has no test, each with its reason. A guarantee or a limit that is not
tested names its row here.

Severity: critical (breaks a guarantee or a pillar), high, medium, low.

| ID | What | Why | Severity | Phase |
|---|---|---|---|---|
| D1 | Cloudflare publishing has run only against a stand-in for Wrangler, a dry run and its local server. Whether a preview can be uploaded before the first publication is not documented | It needs a real account and the owner's approval | high | 0.1 |
| D2 | SFTP has run only against a test server in the same process, without `posix-rename`. `.htaccess` ran on an Apache of our own, not on a hosting company's | It needs a real host | high | 0.1 |
| D3 | 68 countries have rules; the rest are named in a warning, and the skill says how to look them up. What is known is a summary of guides and official pages, not a lawyer's reading, and nothing notices when a law changes. The meaning of the legal texts is not checked, only the operator and the authority | Laws change, and a program cannot judge a legal text | high | 0.2 |
| D4 | The skills have not been compared with and without, on the same site | It needs several runs with a model | medium | 0.2 |
| D5 | Windows is not supported: `npm` and `npx` cannot start there without a shell | Starting them safely needs its own code and CI | medium | 0.3 |
| D6 | FTP and FTPS are not supported | Cheap hosts still offer only that; FTPS needs another library | medium | 0.2 |
| D7 | No installer for agents other than Claude Code | Copying the folders works; ForjIA's installer can be adapted | medium | 0.2 |
| D8 | Contact is only by email or phone | Forms need a server, protection from abuse and privacy rules | medium | 0.2 |
| D9 | The template pins `css-select` 7.0.0, `css-what` 8.1.0 and `domutils` 4.1.2 over the versions Astro's SVG tool asks for | The older ones have known advisories; remove the pins when `svgo` updates | low | continuous |
| D10 | Wrangler is used although Cloudflare now recommends its newer `cf` command | Wrangler's report file is documented and stable | low | 0.3 |
| D11 | Every SFTP plan and upload downloads the files WebmIA owns to compare them, one at a time, and folders left empty are not removed | It is the only sure way to notice a change made on the server; slow above a few hundred files | low | 0.3 |
| D12 | Pages are English or Spanish out of the box; other languages need their seven labels translated | The check blocks publishing until they are | low | 0.2 |
| D13 | Laboratory speed (LCP, CLS) is not measured, only weight | It needs a stable measure in CI | medium | 0.2 |
| D14 | Files put back over SFTP get the server's default permissions, not the ones they had | It matters only for files with unusual permissions | low | 0.2 |
| D15 | No merge queue: two pull requests are tested together only when the second is brought up to date by hand | GitHub offers it only to organizations | low | when it moves to one |
| D16 | Mutants (breaking the code on purpose to see whether a test notices) leave out what publishes over SFTP, starts programs, builds or works in the browser. Texts, regular expressions and the shape of data are not broken either | Those tests take seconds each, too long to repeat for every break; most breaks of a text change only a message | medium | 0.2 |
| D17 | The checks that run in the browser are attacked with chosen pages, not with random ones | Each page takes seconds to open | low | 0.3 |
| D18 | The packages are not archived: a version withdrawn from npm would break the build of old commits | npm rarely withdraws one, and republishing them means keeping the terms of each license (one is LGPL) | low | 0.3 |
| D19 | Only numbers are compared with the confirmed facts. A claim in words, such as "handmade", is checked by the agent, and so is whether a fact really came from the user | A program cannot tell a claim from any other sentence | medium | 0.2 |
| D20 | Whether a site looks good is scored by an agent that did not make it, not by the command, which only stops what is plainly unfinished | No program measures it; the trials compare the scores with what people think | medium | 0.2 |
| D21 | Text over text is measured by the place of each line: words that are turned, moved with `transform` or in a drawing are left out, and so are the marks of a script above and below its letters. Between both ends of a slider nothing is looked at, nor the page with its controls moved at other widths than 360 and 1440 px, nor every combination of several controls | Their boxes are larger than their ink | low | 0.2 |
| D32 | `empty-area` measures one width, 1440 px, and warns without blocking: it cannot tell a hole from space left on purpose. Its limits come from looking at the sites of ten trials | Only a person or another agent sees what a space is for | low | 0.2 |
| D33 | `usual-page` counts nine habits of the home page at 1440 px and warns from five: a page can be ordinary in ways it does not count, and it does not compare a site with the ones made before. Nine and five come from looking at seven sites that a person found alike | Only people say that two sites look alike; keeping past sites would mean storing them | medium | 0.2 |
| D34 | The reference sites of `structures.md` were read, not seen, and nobody has measured which structures serve visitors better | The galleries were not reachable with a browser that sees; it needs real visitors | medium | 0.2 |
| D35 | `first-sight` looks for words, not for sense: whether a person understands the page in a few seconds is asked by the skill and measured by nobody. `scripted-text` ignores figures, and up to 12 different words. The words of a decision prove that they are on the page, not that the decision is good; those of colour and layout may have none | Only visitors can tell | medium | 0.2 |
| D36 | The kinds of business come from schema.org as read on 2026-12-24, part of them compared through a list of another project, and nothing notices when they change. A page's place in a search engine or in an AI answer is not measured | The site did not answer from here; positions need a published site | low | 0.2 |
| D22 | The styles are published without minifying | Vite's minifier drops animations tied to the scroll; the cost is a few KB before compression | low | when it is fixed there |
| D23 | The smoothness of an interaction is not measured, nor whether everything done by dragging can also be done with the keyboard; the look review asks for both | It depends on the device, and a program cannot tell what a scene is for | medium | 0.2 |
| D24 | Which scripts a page asks for at once is read from its HTML and its imports with a pattern, not with a parser: an import written with a comment in the middle is taken for a late one | The build does not write them so | low | 0.2 |
| D25 | The packages for Vercel, IIS and GitHub Pages have been compared with their documentation, not run. nginx and Apache ran on real servers; Firebase and Azure on their local ones; for Netlify, its own reader accepted the headers | They need an account or Windows | medium | 0.2 |
| D26 | Two SFTP publications that start within milliseconds of each other can leave a file that no record names. One of them fails and says so | A real lock would outlive a cut and block the rollback | low | when it happens |
| D27 | The check of numbers does not see those written by a script, in the `content` of a style, in the value of a field or by the `start` of a list | They are rare, and most numbers there are technical | low | 0.2 |
| D28 | A rollback on Cloudflare does not give back the domain that a first publication took with `--adopt`; the plan shows the old records | Wrangler has no command for it | medium | 0.2 |
| D29 | Text enlarged to 200 % without enlarging the page is not checked; the skill asks to look at the zoom of the page | Browsers do it each in their own way | low | 0.2 |
| D30 | A package of more than 4 GB is refused, but no test makes one | It would need that much memory; the limit of files in a build and their usual size keep it far away | low | when it happens |
| D31 | Stryker needs newer versions of three packages under it (`glob`, `minimatch`, `qs`) than it asks for | The ones it asks for have known advisories; remove the pins when it updates | low | continuous |
