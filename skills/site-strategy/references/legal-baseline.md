# Legal baseline for any country

Not legal advice. WebmIA applies one strict baseline everywhere and has no rules per country yet.

## Which laws apply

Two facts decide it, never the server's location: where the operator is, and which people the site
addresses. A site that merely can be opened from a country does not usually address it. Signs that
it does: its language, its currency, delivery there, ads aimed there, a local phone number. In the
European Union this intention is what the regulator looks at [1].

## The baseline

| Topic | What every site does | Who checks |
|---|---|---|
| Tracking | No cookies, no browser storage, nothing loaded from other companies | `webmia verify --browser` |
| Privacy page | Linked from every page; says who is responsible, what is collected, why, for how long, where it goes and which rights people have | The link: `verify`. The text: a professional |
| Legal notice | Linked from every page; identifies the operator | The link: `verify`. The text: a professional |
| Accessibility | WCAG 2.2 level AA | `verify` finds part of it; a person checks the rest |
| Honesty | No invented reviews, scarcity or prices; the total price before any commitment | You |

Without tracking there is normally nothing to consent to, so no banner is needed. If the user wants
analytics, embedded maps or videos, WebmIA cannot publish that yet: say so.

## If tracking is ever added

Rules fall into three groups [2][3]. A site for several countries follows the strictest one.

- **Ask first**: European Union, United Kingdom, Quebec, Brazil, South Korea, Saudi Arabia, China.
- **Let people refuse**: United States, where many states also require obeying the browser's
  Global Privacy Control signal.
- **Inform, and ask in some cases**: Switzerland, the rest of Canada, Japan, Singapore, Australia.

A country that is not listed has not been checked: say so instead of assuming.

## What to do for each country

1. Search the official site of its data protection authority, its consumer authority and its
   accessibility law. Note the address and the date you read it.
2. Look for: what the operator must publish about itself, the language the texts must be in, the
   rights people have and the deadline to answer, the authority to complain to, extra rules for
   the trade (health, finance, food, children).
3. Write the legal pages with those facts. Leave `[[PENDING: …]]` where a fact is missing: it blocks
   publishing on purpose.
4. Tell the user which countries you checked, with sources, and that a local professional must
   review the texts. Set `reviewed_by_professional: true` only when the user says it happened.

## Sources

Last verified: 2026-12-22.

1. EDPB guidelines on territorial scope, summary:
   https://www.hunton.com/privacy-and-cybersecurity-law-blog/2019/11/27/edpb-publishes-final-version-of-guidelines-on-the-gdprs-territorial-scope/
2. Consent by country, a vendor's guide rather than the laws themselves:
   https://cookiechimp.com/blog/where-is-opt-in-cookie-consent-required
3. State privacy laws in the United States:
   https://www.bytebacklaw.com/2026/06/u-s-state-privacy-law-landscape-expands-to-24-states-what-the-latest-legislative-wave-means-for-businesses/
4. Accessibility laws by country, not exhaustive: https://www.w3.org/WAI/policies/
5. Data privacy laws existed in 172 countries in 2025:
   https://www.privacylaws.com/reports-gateway/articles/int194/int194dp2025/
