# Structures

Last verified: 2026-12-24. The sites below were read, not seen: their pages, or what their authors write about them. They show how a site can be built, not how it looks. Take the idea of one,
never its drawing, texts or code: they belong to their authors.

## Draw before designing

Left to choose, a model makes one page again and again: a bar that ends in a button, a witty heading beside a
picture, text and image in turns, prices, questions that unfold, the action once more and a dark footer. The
subject changes and the site does not. So the first step is not a choice:

1. Run `webmia draw` and save what it prints beside the site, as `hands.json`: nothing else keeps it. It deals three hands, with nothing in common between them: structure, navigation, kind of
   picture, ground, type, heading, answer to the visitor, ending and density.
2. Take the hand whose **structure** serves these visitors best: with it they find what they came for sooner than
   with the other two. That it is strange is no reason against it. Change one value at most, and only because this public could not use
   it or the user asked for something else. Say which and why.
3. Copy the hand to `design.md`, and its structure to `design.structure` in `site.yaml`.
4. Write one line for each value: what it becomes **in this trade**. "A board" in a clinic is not
   the board of a station.

What the user asked for wins over the hand. Do not draw twice for one site. The hand is dealt at random, so two values can
contradict each other: the structure wins, then the picture, and the ground takes its colours from the picture. When the structure
already is an answer to the visitor (`tool`, `questions`), the "answer" of the hand may go, and that is not the one change.

If the picture is a photograph and there is none, [imagery.md](imagery.md) says where it comes from: a render of a real scene with that
light and that crop, never a drawing in its place. Printed inks on a strong flat colour are what a model falls back on
once it has left the usual page: they are for the hand that says so, and for no other.

## The structures

| Name | What it is, and where it was read | On a phone |
|---|---|---|
| `tool` | The calculator or the maker is the first screen. The Platter, catering: event, guests and menu give a price at once. Koyo, tea house: a drink that people compose | One question under another, and the result in a `sticky` strip at the foot: its figure and a link to the rest |
| `questions` | What brings you? After Midnight, help at night: a finder of the right route, without an account. SIHA, skin care, and Furever, cat rescue: a few questions, and the answer is one of theirs | Large answers, one question per screen |
| `index` | The list is the page. Royal Sites Ireland: a name, one sentence and six places. Casa Momo, apartments: nine rows with size, guests and parking | Rows of two lines, the fact that decides at the end |
| `board` | Now rules. Dollop, café: open or closed according to the hour, and a board of what is coming. Brutalife, culture: a line of news and a table of all the past ones | Today first, the rest folded by day |
| `people` | Silkhaus, law: portraits, signed notes and the address of each partner, in place of services | One person per screen, with their address |
| `document` | Indenture and Barrister, law: numbered clauses, fine rules, fees at the start. Lexford, law: each case with its heading of court, date and matter | One column; the notes go under their clause |
| `letter` | Kept, therapy: a page written as a letter, set like a good book, with its fees and its terms | The same, with the margin notes between paragraphs |
| `course` | Tallow, a dining counter: three lines that say what the evening is, then the menu course by course. Gooseberry Lane, nursery: the day by its hours | It is already a phone's structure: one moment under another |
| `chapters` | Where Opportunity Takes Root, a study: eight numbered chapters, a counter and a different design in each | The counter stays at an edge, small |
| `book` | Leporello, portfolio: a folded paper that opens page by page and ends in its back cover | A vertical strip. With less motion it lies flat |
| `map` | Wildstay, cabins: a drawn plan with a pin for each stay. Stillroom Hearth, therapy: a tour of the house by its rooms | The plan above, the list of its places under it |
| `strip` | Gobo, studio: one band of works that people drag or scroll | The band goes on by itself with the thumb, and has buttons |
| `desk` | Nostalgia Computer and Dockfolio, portfolios: things on a surface that open in windows | A grid of the same things; each opens as a page |
| `doors` | Union Boulangerie, Paris: which of the two shops? Whitcombe, law: glass doors that open into the firm. Ammolite, restaurant: three buttons and the room | The doors one above another, all in the first screen |
| `wall` | Office Ben Ganz, studio: pieces from edge to edge, each with its name and its part | Two columns with some pieces across both |

A structure is not an opening on top of the usual page. The **whole** home page is made with it: if what follows the first
screen is again a stack of scenes with a heading each, it has not been used.

Other ideas read there, for the small answers: ingredients scattered over the site that people collect for a recipe
(Union Boulangerie), fees with a worked example (Penhallow, law), a card that shows the same place by night (Wildstay), a minute of
breathing on the first page (Stillroom Hearth).

## What any of them keeps

- The first screen says the trade, the place or for whom, and how to act, in words, whatever its structure.
- One `h1`, headings in order, and an order of reading in the HTML that makes sense without the design.
- What stays fixed, in a corner or at an edge, covers no words at any point of the scroll: give it a ground of its own and its
  own room in the margin of the page.
- What is dragged, turned or opened also has buttons, and works with the keyboard. A plain list goes to the same places as a map or
  a desk.
- All pages are reached from any page. A menu that is not a bar at the top has its name written.
- `site.yaml`'s other pages do not repeat the structure in small: each has the one its content asks for, in the same type,
  ground and kind of picture.

## Sources

- https://www.siteinspire.com/websites and https://www.awwwards.com/websites/sites_of_the_day/: Union Boulangerie, Royal Sites
  Ireland, SIHA, Office Ben Ganz, Casa Momo and Where Opportunity Takes Root, and the pages of each site.
- https://www.framer.com/marketplace/templates/: the page of each template named above.
- https://www.designrush.com/best-designs/websites/trends/most-creative-website-designs: Ammolite.
