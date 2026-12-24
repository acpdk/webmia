---
name: search-and-answers
description: >
  Makes a WebmIA site findable in search engines, on maps and in the answers of AI assistants: the words
  people really type, a page for each intention, titles, the data of the business that machines read, and
  passages that answer by themselves. Use when pages are planned or finished, or when the user says "SEO",
  "Google", "nobody finds us" or "that ChatGPT recommends us". Not for choosing the pages of a new site
  (use site-strategy) or for its domain and publication (use deploy).
---

# Search and answers

Make each page the best answer to one thing people look for, and tell machines the same facts it
tells people. There is no separate trick for AI: Google says its AI answers use the same
foundations as search, and that special files, special markup and text cut in pieces are not needed [1].

## When to use

- After `site-strategy`, to check the pages against what people look for, and again when they are built.
- The site is online and does not appear for what it offers.

**Not this skill:** the plan of a new site (`site-strategy`), its words (`copywriting`), publishing
(`deploy`).

## Inputs

- `site.yaml`: `site`, `pages`, `facts`. The words customers use when they write or call.
- Online already: the queries that Search Console shows for it.

## Decision points

Only when this skill is used alone; inside `web-start` the brief has settled them. Ask in the user's
language. In a run without questions, take the recommended option.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| Do customers come to you, or do you go to them? | Your address (recommended if there is a door) / the towns you serve, without publishing a home address | Step 3, for a business with a region |
| Do you have a profile on Google Maps or a network? | Its address, to link both / you will create it: the steps go in the summary | Step 6 |

## Workflow

1. **Intentions.** List what people would type or ask aloud, in their words: the trade and the place, the
   problem before they know its name, the price, "is it open", the comparison. With a search tool, look at what
   appears today for the first three, and note what those pages do not answer. Without one, say that nobody looked.
2. **A page for each.** Give each intention one page of the plan. Two that want the same answer share it;
   an important one without a page gets a page or a section. Never a page for each town or synonym with
   the same text: Google treats it as abuse [1].
3. **The business.** Fill in `business` in `site.yaml`: `trade` (the words a customer would type), the most exact `type`,
   `address` or `serves`, `hours`, and `profiles`. The template turns it into structured data. It says only what the pages show too.
4. **Titles and descriptions,** one by one: what it is and where in the home page's; the intention first in
   the others. The heading of the page may be freer, because the title already said it.
5. **Passages that stand alone.** Under a heading that names the question, the first sentence answers it whole:
   with its subject, its figure, its place and its condition, so that it is still true when quoted without the page. Then the
   detail. Include what only this business knows: its method, its figures, its exceptions. What any site could say
   is what no answer quotes.
6. **Off the page,** which decides much of local search: tell the user to verify the site in Search
   Console and to keep the same name, address and hours in their Google Business Profile. Only they can do it.
7. **Record** `decisions.search` (the intention the site is built for, and the words of its title or heading that
   take it) and `decisions.answers` (the question, and the passage that answers it alone).

## Defaults

- All that matters is text in the HTML as it is sent. What appears on choosing an option is in the page from the
  start, and a script only shows it.
- Links say where they go: "prices of a first visit", not "more". Every page is linked from the content of another, not
  only from the menu.
- The home page carries the name of the site and the data of the business; the other pages need no data of
  their own.
- `faq` markup brings no special result in Google since May 2026: write the questions for people.
- `llms.txt` is not made: Google ignores it [1], and it is one more file to keep true.
- Nobody can promise a position or that an assistant will name the site. Do not.

## Review gate

- `webmia verify --browser` gives no `business-data`, `structured-data`, `unseen-data`, `result-words`,
  `scripted-text` or `decisions`.
- Each page of `site.yaml` that is not legal has its intention in `purpose`, and no two share one.
- The passage of `decisions.answers`, read alone, names the subject and is true.

## Gotchas

- `result-words` → the title is a slogan, or only the name → the trade and the place go in the title; the slogan
  goes in the heading.
- `unseen-data` → machines are told an address, an hour or a profile that no page shows → show it, or take it
  out of `business`.
- `scripted-text` → a tool writes its answers with a script → put every answer in the HTML and let the script or
  `:has()` show one.
- `structured-data` with an opinion → stars about oneself → remove them: Google does not show them.
- An example site → its data says that the business is invented → nobody looks for its position.
- A keyword repeated in every heading → it reads like a machine and does not help → once in the title, and then as
  people talk.

## Resources

- [1] Google, [Optimizing your website for generative AI
  features](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), read on 2026-12-24.
- Google, [LocalBusiness](https://developers.google.com/search/docs/appearance/structured-data/local-business) and
  [site names](https://developers.google.com/search/docs/appearance/site-names), read on 2026-12-24.
