# The site file

`webmia validate` checks this file. Unknown fields are errors.

```yaml
version: 1
content: real                     # or example: an invented business; every page then says so
site:
  name: <short-name>              # lowercase and hyphens; also the Cloudflare Worker's name
  title: <Brand>                  # the brand, shown in the header
  description: <What it is, and where.>
  url: https://www.example.com    # only https:// and the domain
  language: <en>                  # BCP 47 tag of the texts
  owner:
    name: <Person or company>     # who answers for the site
    email: hello@example.com      # public: it appears in the footer
    phone: "<+00 000 000 000>"    # optional
business:                         # what search engines are told; the pages must show the same
  trade: <Words a customer types>  # the trade as people say it, in the site's language. Up to 60 characters
  type: <LocalBusiness>           # the most exact kind of schema.org, or a list of up to three; a wrong one is answered with those there are
  address:                        # if there is a door
    street: <Street and number>
    locality: <Town>
    region: <Region>              # optional, as is postal_code
    postal_code: "<00000>"
    country: <XX>
  serves: [<Town>, <Region>]      # where it goes, or whom it serves; instead of the address or besides it
  hours:                          # optional: 24 hours, in quotes; several entries for a day that closes at noon
    - days: [Monday, Tuesday]     # in English
      opens: "<09:00>"
      closes: "<14:00>"
  profiles: [https://...]         # optional: its pages on maps and networks, linked from the site too
facts:                            # what the user confirmed; every number on the site must be here
  - "<One fact, with its figure>"   # as the pages write it: 2,500 is not 2500. Up to 300 characters
strategy:
  audience: <Who comes, in what situation and with which doubt.>
  goal: <One measurable goal.>
  primary_action:
    label: <Verb and what happens>
    href: mailto:hello@example.com   # a page, mailto:, tel: or https://
decisions:                        # what was decided, with its proof; verify looks for the words on the page
  psychology:
    decision: <Which doubt is resolved, and how.>   # up to 300 characters
    page: /                       # one of the pages
    words: <Words of that page>   # copied as they are, up to 200; in its title, its description or its text
  search: { decision: <What people look for.>, page: /, words: <Words> }
  answers: { decision: <The question answered alone.>, page: /<page>/, words: <The passage> }
  brand: { decision: <What people will remember.>, page: /, words: <Words> }
  colour: { decision: <Where the colours come from, and their job.>, page: / }   # words are optional here
  layout: { decision: <How it is built, and why it serves the visitor.>, page: / }
pages:                            # the home page and both legal pages are required
  - path: /                       # lowercase words and hyphens, ending in /
    title: <What it is and where>   # up to 70 characters, unique
    description: <What the visitor finds.>   # up to 170, unique
    purpose: <The question it answers, and its scenes.>     # for you, never shown
  - path: /<page>/                # one for every other page
    title: <Title in the browser and in search engines>
    menu: <One to three words>    # its label in the menu; without it the page is not there, as when the main action already goes to it
    description: <What the visitor finds.>
    purpose: <The question it answers, and its scenes.>
  - path: /privacy/
    title: Privacy
    description: What happens to personal data on this site.
    purpose: Inform about personal data.
    index: false                  # keep it out of search engines; true by default
  - path: /legal-notice/
    title: Legal notice
    description: Who runs this site.
    purpose: Identify the operator.
    index: false
design:
  idea: <Something true of this business and no other.>   # one sentence every visual choice follows
  structure: <index>              # from the hand taken of `webmia draw`: how the home page is made
  imagery: photos                 # photos; renders; illustration for any drawing, engraving, inks or plan; type for only letters
  avoid:
    - Identical cards in a row
legal:
  operator_country: <XX>          # where the business is, ISO 3166-1 alpha-2
  audience: [<XX>, <YY>]          # countries it addresses, or the word worldwide
  privacy_page: /privacy/
  notice_page: /legal-notice/
  reviewed_by_professional: false
deploy:
  target: cloudflare
  custom_domain: true             # false for a free workers.dev address
```

With `custom_domain: false`, `site.url` must be `https://<name>.<subdomain>.workers.dev`: `<name>` is
`site.name` and `<subdomain>` is the account's, which the user finds in Cloudflare's dashboard under
Workers & Pages.

To upload it by hand anywhere else with `webmia pack`, or when nobody has decided where it will live:

```yaml
deploy:
  target: files
```

For a host with SFTP, replace the last block:

```yaml
deploy:
  target: sftp
  sftp:
    host: sftp.example.com
    port: 22                      # 22 by default
    user: example
    host_key: SHA256:...          # leave it out at first: webmia deploy check shows it
    remote_path: public_html      # the public folder of the site
    state_path: webmia-state/<short-name>   # records and backups: one for each site, outside public folders
    preview_path: preview_html    # optional: the folder of a separate subdomain
    preview_url: https://preview.example.com
```

Write every remote folder from the login folder, or every one from `/`. Passwords and keys never
go in this file.
