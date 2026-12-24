# Look review

The question is not "is it different?" but "would a good studio publish it this year?".

**Who:** someone who did not make it. With subagents, open a new one and give it only the captures, the
address of the preview to use it, the references, the user's request in their words and this page: not your reasons. Without them,
finish something else first and score each line by pointing at a place in a capture. Nobody else has
looked, so the most it can reach is 16: that passes, and you tell the user that it was not reviewed.

**With what:** captures of each screen of the page on a phone and a desktop, at real size, and the first
screen at 320, 720, 960, 1920 and 2560 px. `webmia verify --browser` leaves them in `.webmia/screenshots/screens/`. A
long page shrunk to one picture hides everything this review looks for.

Before scoring, read each caption and label while looking at its picture, in every position of every control:
both say the same thing, hour, quantity and light included. `-moved-first` and `-moved-last` show each page with its controls at both ends. Then write the five worst things of each page. All of them are fixed, whatever the
total.

Score each line 0, 1 or 2. A 2 needs a place in the captures that proves it.

| | 0 | 2 |
|---|---|---|
| **Structure** | Heading beside a picture, then one scene under another | The home page is built as its hand says from beginning to end, and serves its visitors better so |
| **First screen** | Letters on a flat colour | Full of what its structure opens with, and what, where and action are clear |
| **Pictures** | None that the hand asked for, flat geometry, stock clichés, or things on a table once more | Specific, of the kind of the hand, sharp, one family |
| **Composition** | Heading, text and row, one below another; a left column and dead space at 1440 px | Each part composed for its content, the whole width works, and emptiness frames something |
| **Depth** | Stacked flat bands | A clear light, layers, things that cross |
| **Type** | Two sizes, default spacing | Six sizes with a job, tight display, cared-for details |
| **Colour** | A strong colour per band, or default black and white | Taken from the subject, in proportion |
| **Brand** | The name at the top, and pages that could be of several sites | With the name covered, an inner page and the 404 page are of this site and of no competitor |
| **Frame** | Header with a name, footer with links | Both drawn for this site |
| **Response** | Links change colour and little more | One interaction that belongs to the subject, tried with mouse, keyboard and touch, and states in every control |
| **Content** | Three thin blocks | It answers the visitor's questions with confirmed facts |

- No command finds these, so look for them on purpose: a paragraph over someone's legs or face, a label against its neighbour, a
  column that ends half a screen before the one beside it, words that peep over or beside a floating header, a heading out of the margin, an
  email broken in two lines, a header over words that scroll.
- Less than 18 (16 when nobody else could look), or any 0: not finished. Fix the lowest line first and score again with new captures.
- When the user asked for only letters, "Pictures" is scored on the letters themselves, and "Depth" on
  the hierarchy of the page.
- "Response" is scored on the page in use, not on still captures: use it, and capture it before, during
  and after.
- Then answer in one line each: which year does it look from? Which site of the references would it sit
  beside? What would you cut? What would
  a visitor tell someone else about it? With its words covered, what trade would you say it is? A site that could be of any trade scores 0 in Structure.

Write the scores, the places and the answers in `design.md`. A score without its place counts as 0.
