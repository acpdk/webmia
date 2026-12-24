---
name: verify
description: >
  Proves that a WebmIA site is ready: builds it, runs the file checks and the browser checks on
  phone and desktop, reads the report and the screenshots, and covers by hand what no tool can
  see. Use after any change to a site, before showing or publishing it, or when the user asks "is
  it ready?", "does it work on mobile?" or "is it accessible?". Not for fixing the design (use
  astro-build) or for checking a site already online (use deploy).
---

# Verify

Show with files, not with opinions, that this exact build can be published. Publishing refuses any
build without a passing report, and a changed file cancels the report.

## When to use

- At the end of every change, and before `deploy`.

**Not this skill:** changing pages (`astro-build`), the site once online (`webmia deploy verify`, in
`deploy`).

## Inputs

- The site's folder, with `npm ci` done.
- Chromium. If it is missing, the command's answer says how to install the right one;
  `WEBMIA_CHROMIUM` can hold the path of another.

## Decision points

Ask in the user's language. In a run without questions, take the recommended option.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| A check fails because of something you asked for: what gives way? | The request, with an alternative that passes (recommended) / the site stays unpublished until it is solved | Step 3 |
| Has a professional reviewed the legal texts for your countries? | Not yet: publish knowing it (only if the user accepts it) / yes: record it / wait | *Always*, before the first publication |

There is no option to skip a check. If a check is wrong, report it as a bug in WebmIA.

## Workflow

1. **Build.** `webmia build --preview` while texts are pending, `webmia build` for the real one.
2. **Check.** `webmia verify` for a fast answer, `webmia verify --browser` for the full one. While designing,
   `--page /<page>/` opens only that page; that report does not allow publishing.
3. **Fix causes, not symptoms.** Group `data.problems` by `rule`: the same one on every page is a
   fault in the layout. Then build and check again.
4. **Look.** Open every screenshot in `.webmia/screenshots/screens/`, one per screen of each page. Look for text over images, cut words,
   lonely elements, empty areas and anything `design.avoid` lists. The first screens at
   320, 720, 960, 1920 and 2560 px are there too, and `-moved-first` and `-moved-last`, with every slider, option
   and folded answer moved to each end: read there whether words and picture still agree. If the look review in `design.md` is older than this build,
   repeat it.
5. **By hand**, because no tool sees it:
   - Tab through each page: the focus is visible, in reading order, and never trapped.
   - At 200 % zoom nothing is lost.
   - Read links and `alt` texts out of context: they still make sense.
   - **Facts.** Read every sentence that states something about the business and find its entry in
     `facts`. The command compares only numbers: "handmade", "family-run" or "the oldest in town" pass
     it. What has no entry is asked or removed.
6. **Report** in the user's language: what passed, what you looked at yourself, what nobody has
   checked (screen readers, real phones, legal texts), and the six decisions of `data.decisions`, a line
   each. Read the page around the words that prove each one: the command only knows that they are there.

## Review gate

- `.webmia/verify.json` has `passed: true`, `browser: true` and `mode: production`.
- You opened the screenshots after the last build.
- The report to the user separates what was checked from what was not.

## Gotchas

- `unconfirmed-number` → the page shows a number that `facts` lacks → ask the user, then write it in
  `facts` as the page shows it. Never add it to make the check pass: that is how an invented figure
  goes online. Dates, sums and quoted laws go there too, with where they come from.
- "dist/ changed after the last build" → a file was edited in `dist/` → edit `src/` and build.
- Passing is not being accessible → automatic tools find only part of the barriers → say "passes the
  automatic checks", never "is accessible" or "complies with the law".
- `site-title` → the page writes its own `<title>` → take it from `site.yaml` through `Base.astro`.
- `file-type` → a host could run that file or read it as settings → leave it out of `public/`.
- `console` with "Content Security Policy" → something tries to load inline code or another
  company's → remove it; do not loosen the policy.
- Exit code 3 → Chromium or the dependencies are missing → follow `next` in the answer.

## Resources

- `webmia help` lists the commands. Each answer has `summary`, `data`, `warnings` and `next`.
