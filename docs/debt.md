# Known debt

Part of the [foundations](FOUNDATIONS.md).

What is missing, what is a shortcut and what has no test. Each row is removed in the stage of the [roadmap](roadmap.md)
that it names, or when what it waits for happens. A guarantee or a limit that is not tested names its row here.

A row is **critical** when it can let something be published without approval or unchecked, lose files of the person or
of a site, leak a secret or the data of a visitor, or when a promise about any of these has never been tried where it
matters. Critical rows are closed in stage 1. Everything else is **minor**: a limit that refuses or slows work, a gap in
the tests or a thing that no program can judge. The critical ones come first, and then the ones that weigh more.

A number is never used again. A row that is paid is deleted, and the pull request that pays it names it.

| Debt | What | Class | Why | Stage |
|---|---|---|---|---|
| D1 | Cloudflare publishing has run only against a stand-in for Wrangler, a dry run and its local server. Whether a preview can be uploaded before the first publication is not documented | Critical | It needs a real account and the owner's approval | 1 |
| D2 | SFTP has run only against a test server in the same process, without `posix-rename`. `.htaccess` ran on an Apache of our own, not on a hosting company's | Critical | It needs a real host | 1 |
| D3 | 68 countries have rules; the rest are named in a warning, and the skill says how to look them up. What is known is a summary of guides and official pages, not a lawyer's reading, and nothing notices when a law changes. The meaning of the legal texts is not checked, only the operator and the authority | Minor | Laws change, and a program cannot judge a legal text | 2 |
| D4 | The skills have not been compared with and without, on the same site | Minor | It needs several runs with a model | 2 |
| D5 | Windows is not supported: `npm` and `npx` cannot start there without a shell | Minor | Starting them safely needs its own code and CI | 3 |
| D6 | FTP and FTPS are not supported | Minor | Cheap hosts still offer only that; FTPS needs another library | 2 |
| D7 | No installer for agents other than Claude Code | Minor | Copying the folders works; ForjIA's installer can be adapted | 2 |
| D8 | Contact is only by email or phone | Minor | Forms need a server, protection from abuse and privacy rules | 2 |
| D13 | Laboratory speed (LCP, CLS) is not measured, only weight | Minor | It needs a stable measure in CI | 2 |
| D16 | Mutants (breaking the code on purpose to see whether a test notices) leave out what publishes over SFTP, starts programs, builds or works in the browser. Texts, regular expressions and the shape of data are not broken either | Minor | Those tests take seconds each, too long to repeat for every break; most breaks of a text change only a message | 2 |
| D19 | Only numbers are compared with the confirmed facts. A claim in words, such as "handmade", is checked by the agent, and so is whether a fact really came from the user | Minor | A program cannot tell a claim from any other sentence | 2 |
| D20 | Whether a site looks good is scored by an agent that did not make it, not by the command, which only stops what is plainly unfinished | Minor | No program measures it; the trials compare the scores with what people think | 2 |
| D23 | The smoothness of an interaction is not measured, nor whether everything done by dragging can also be done with the keyboard; the look review asks for both | Minor | It depends on the device, and a program cannot tell what a scene is for | 2 |
| D25 | The packages for Vercel, IIS and GitHub Pages have been compared with their documentation, not run. nginx and Apache ran on real servers; Firebase and Azure on their local ones; for Netlify, its own reader accepted the headers | Minor | They need an account or Windows | 2 |
| D28 | A rollback on Cloudflare does not give back the domain that a first publication took with `--adopt`; the plan shows the old records | Minor | Wrangler has no command for it | 2 |
| D33 | `usual-page` counts nine habits of the home page at 1440 px and warns from five: a page can be ordinary in ways it does not count, and it does not compare a site with the ones made before. Nine and five come from looking at seven sites that a person found alike | Minor | Only people say that two sites look alike; keeping past sites would mean storing them | 2 |
| D34 | The reference sites of `structures.md` were read, not seen, and nobody has measured which structures serve visitors better | Minor | The galleries were not reachable with a browser that sees; it needs real visitors | 2 |
| D35 | `first-sight` looks for words, not for sense: whether a person understands the page in a few seconds is asked by the skill and measured by nobody. `scripted-text` ignores figures, and up to 12 different words. The words of a decision prove that they are on the page, not that the decision is good; those of colour and layout may have none | Minor | Only visitors can tell | 2 |
| D9 | The template pins `css-select` 7.0.0, `css-what` 8.1.0 and `domutils` 4.1.2 over the versions Astro's SVG tool asks for | Minor | The older ones have known advisories; remove the pins when `svgo` updates | Every stage |
| D10 | Wrangler is used although Cloudflare now recommends its newer `cf` command | Minor | Wrangler's report file is documented and stable | 3 |
| D11 | Every SFTP plan and upload downloads the files WebmIA owns to compare them, one at a time, and folders left empty are not removed | Minor | It is the only sure way to notice a change made on the server; slow above a few hundred files | 3 |
| D12 | Pages are English or Spanish out of the box; other languages need their seven labels translated | Minor | The check blocks publishing until they are | 2 |
| D14 | Files put back over SFTP get the server's default permissions, not the ones they had | Minor | It matters only for files with unusual permissions | 2 |
| D15 | No merge queue: two pull requests are tested together only when the second is brought up to date by hand | Minor | GitHub offers it only to organizations | When it moves to one |
| D17 | The checks that run in the browser are attacked with chosen pages, not with random ones | Minor | Each page takes seconds to open | 3 |
| D18 | The archive of packages leaves out the image libraries of Astro (`@img/sharp-*`), so if npm withdraws the version of an old commit, a site whose pages use `<Image>` cannot be built with it | Minor | They are under the LGPL: handing them on means offering their sources too | 3 |
| D21 | Text over text is measured by the place of each line: words that are turned, moved with `transform` or in a drawing are left out, and so are the marks of a script above and below its letters. Between both ends of a slider nothing is looked at, nor the page with its controls moved at other widths than 360 and 1440 px, nor every combination of several controls | Minor | Their boxes are larger than their ink | 2 |
| D22 | The styles are published without minifying | Minor | Vite's minifier drops animations tied to the scroll; the cost is a few KB before compression | When it is fixed there |
| D24 | Which scripts a page asks for at once is read from its HTML and its imports with a pattern, not with a parser: an import written with a comment in the middle is taken for a late one | Minor | The build does not write them so | 2 |
| D26 | Two SFTP publications that start within milliseconds of each other can leave a file that no record names. One of them fails and says so | Minor | A real lock would outlive a cut and block the rollback | When it happens |
| D27 | The check of numbers does not see those written by a script, in the `content` of a style, in the value of a field or by the `start` of a list | Minor | They are rare, and most numbers there are technical | 2 |
| D29 | Text enlarged to 200 % without enlarging the page is not checked; the skill asks to look at the zoom of the page | Minor | Browsers do it each in their own way | 2 |
| D30 | A package of more than 4 GB is refused, but no test makes one | Minor | It would need that much memory; the limit of files in a build and their usual size keep it far away | When it happens |
| D31 | Stryker needs newer versions of three packages under it (`glob`, `minimatch`, `qs`) than it asks for | Minor | The ones it asks for have known advisories; remove the pins when it updates | Every stage |
| D32 | `empty-area` measures one width, 1440 px, and warns without blocking: it cannot tell a hole from space left on purpose. Its limits come from looking at the sites of ten trials | Minor | Only a person or another agent sees what a space is for | 2 |
| D36 | The kinds of business come from schema.org as read on 2026-12-24, part of them compared through a list of another project, and nothing notices when they change. A page's place in a search engine or in an AI answer is not measured | Minor | The site did not answer from here; positions need a published site | 2 |
