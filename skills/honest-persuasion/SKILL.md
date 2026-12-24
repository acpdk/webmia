---
name: honest-persuasion
description: >
  Applies to a WebmIA site the psychology that has evidence behind it: being understood at first sight,
  answering the doubt that stops each visitor, giving reasons to trust that can be checked, and taking
  steps away before the action. Use after the pages are planned, when a site is visited but nobody
  writes or buys, or when the user says "it does not convince" or "make it sell more". Not for the
  words themselves (use copywriting) or for being found (use search-and-answers).
---

# Honest persuasion

Decide what each visitor doubts and where the page resolves it. What works is being clear, being
believed and asking for little. Tricks work less than their fame, and many countries punish them.

## When to use

- After `site-strategy`, before `copywriting`: the doubts decide the order of each page.
- A finished site brings visits and no enquiries.

**Not this skill:** pages and goal (`site-strategy`), words (`copywriting`), look (`art-direction`),
search engines (`search-and-answers`).

## Inputs

- `site.yaml`: `strategy`, `pages[].purpose`, `facts`.
- What customers ask before buying, and what made the last ones hesitate or leave.

## Decision points

Only when this skill is used alone; inside `web-start` the brief has settled them. Ask in the user's
language. In a run without questions, take the recommended option.

| Question | Options (recommended first) | Ask when |
|---|---|---|
| What do people ask or fear before saying yes? | Their own words (recommended) / the doubts you deduce, marked as yours | Step 1, for a real business |
| Can the condition that worries them be said openly? | Say it beside the price (recommended) / leave out the promise it limits | A price, a term or a limit is missing from the pages |

## Workflow

1. **Doubts.** In `copy.md`, a table: the doubt in the visitor's words, the fact that resolves it, and the
   page and place where it goes. Five or six, by how often they stop somebody. A doubt without a fact is
   asked to the user, or answered with what is not known.
2. **First sight.** On a phone, without scrolling, the page says what this is, where or for whom, and gives
   something to do. The words of the trade are in it, not only the wit.
3. **Doubt beside its place.** Each answer goes where the doubt appears: what it costs beside the thing, how to
   cancel beside the order, who answers and when beside the address. A page of questions at the end
   gathers only what has no place.
4. **Reasons to believe.** At least three that a stranger can check: who does it, by name; the whole price,
   with what it does not include; an address; a register number; how the work is done; what the
   business does not do. Reviews only if they exist, with where they can be read.
5. **Fewer steps.** Count what the visitor does from the first screen to the action, and what it asks of them. Remove
   what is not needed to begin. Say what happens afterwards, who answers and when.
6. **Choice.** With several options, say how they differ in the terms the visitor uses, and which one suits
   whom. Preselect nothing that costs money or gives permission.
7. **Record** the decision that weighs most in `decisions.psychology` of `site.yaml`: the doubt, how it is
   resolved, the page, and the words on it that do it.

## Defaults

- What the evidence says. In 6,700 online shop experiments [1], changing colours gave 0.0 % on average, and buttons and
  calls to action slightly less than nothing. Scarcity (2.9 %), what others do (2.3 %) and urgency (1.5 %) gave a
  little, in shops, where they were probably true. No effect of that size is promised to a user.
- Colour is chosen for the brand, the subject and contrast, never because a colour "sells" or "gives confidence".
- Scarcity, deadlines and what others do are said only when they are true, in `facts`, and still true
  tomorrow without anybody touching the page.
- The way out is as easy as the way in: cancelling, refusing and asking a person are in sight.
- Someone in a bad moment (illness, a divorce, a debt, a death) gets calm, order and the next step. No urgency at
  all.

## Review gate

- `webmia verify --browser` gives no `first-sight`, `no-way-on`, `ticked-box` or `decisions`.
- The table of doubts is in `copy.md`, and each answer is found on the page and place it names.
- Someone who has not seen the site, shown its first screen for a few seconds, says what it is, where and what to do. With nobody to ask,
  say that nobody was asked.
- No sentence of the site would stop being true if the visitor waited a day.

## Gotchas

- `first-sight` → the heading is clever and the trade is only in the menu or the photo → put the trade and the
  place in words on that screen, inside its composition, not as a label above the heading.
- `no-way-on` → a page ends when its text ends → link to what the reader wants next, inside the text. It is not a banner
  with the action again.
- Trust is asked for ("trust us", "quality") → nobody believes an adjective → replace it with the fact that
  would prove it.
- The site lists the merits of the business → visitors look for their own case → begin with their situation.
- A conversion figure read somewhere → it was another shop, or a simulation → do not repeat it as a promise.

## Resources

- [1] W. Browne and M. Swarbrick Jones, *What works in e-commerce: a meta-analysis of 6,700 online
  experiments* (2017), figures read on 2026-12-24 in the
  [copy kept by gwern.net](https://gwern.net/doc/economics/advertising/2017-browne.pdf).
