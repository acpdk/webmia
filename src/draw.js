/** Attack: none, it takes nothing from outside: it draws from the lists below. */
import { randomInt } from "node:crypto";

/**
 * How the home page is made. `opensWith` says what the first screen shows, and a picture is asked for only when
 * it is one. The page that tells its story in one scene below another is left out: every model writes it alone.
 * Where each one was seen is in skills/art-direction/references/structures.md.
 */
export const STRUCTURES = {
  tool: {
    is: "the useful thing works on the first screen, and the rest hangs from its result",
    opensWith: "use",
  },
  questions: {
    is: "visitors say what brings them, and the page becomes the answer to that",
    opensWith: "use",
  },
  index: { is: "the list of what there is, with its facts; each row opens or leads on", opensWith: "list" },
  board: { is: "what is on now, today or this week rules the page", opensWith: "list" },
  people: {
    is: "who does the work comes first, by name, and everything is reached through them",
    opensWith: "picture",
  },
  document: {
    is: "a paper of this trade, with its order, its numbering and its margins",
    opensWith: "words",
  },
  letter: {
    is: "one text from beginning to end, signed, with notes and pictures in its margin",
    opensWith: "words",
  },
  course: {
    is: "the thing itself in the order it happens, hour by hour or piece by piece",
    opensWith: "words",
  },
  chapters: {
    is: "numbered chapters, each with its own design, and a counter that says where you are",
    opensWith: "picture",
  },
  book: { is: "sheets that unfold or turn, with a cover, contents and a back cover", opensWith: "picture" },
  map: { is: "a place seen from above or cut open, whose parts are the doors", opensWith: "picture" },
  strip: { is: "one band that runs from side to side with everything on it", opensWith: "picture" },
  desk: { is: "a surface with things on it that open, all in one window", opensWith: "picture" },
  doors: {
    is: "two or three ways in that fill the window, and nothing else until one is chosen",
    opensWith: "picture",
  },
  wall: { is: "pieces of unequal size from edge to edge, with the words inside them", opensWith: "picture" },
};

const AXES = {
  structure: Object.keys(STRUCTURES),
  navigation: [
    "numbers down one side that stay, each with its name",
    "a bar at the foot of the screen, as the dock of a computer",
    "the first sentence of the page, whose words are the links",
    "a contents page that covers everything, opened by a word",
    "each link in its own corner of the window",
    "tabs on the edge, as in a file",
    "the pages in large letters as part of the home page, and one line on the others",
    "a plain line of words at the top, with no button in it",
  ],
  picture: [
    "photographs to the edges, all in the light of one hour",
    "photographs in black and white, cut hard",
    "photographs of hands at work, very near",
    "small photographs with a caption, on a lot of paper",
    "cut-out photographs that overlap, each with its shadow",
    "a drawing in one line of ink",
    "cut paper, with the shadow of each piece",
    "two printed inks with their grain, out of register",
    "an engraving, all lines",
    "a section, a map or a diagram drawn to scale",
    "blocks in isometric view, built from repeated pieces",
    "one object alone on nothing, larger than the window",
    "a material so close that it becomes a surface",
    "the whole place from the air, with small things in it",
    "a set of small pictures of the same size, as in a catalogue",
    "characters, as in a storybook",
    "large letters and figures, and no other picture",
  ],
  ground: [
    "very light, almost the colour of the paper, and the pictures bring the rest",
    "the pictures are the ground, and the words go in their quiet part",
    "white in the page, and one part in full colour",
    "white, with black text and one colour that appears three times",
    "one strong colour over everything, and the text in one other",
    "dark all over, with light only where people look",
    "two colours that divide the window",
    "the paper this trade writes on",
    "a different colour for each page",
    "the colour of the material, and its shades",
    "greys, and the colour only in the pictures",
  ],
  type: [
    "a condensed sans, very large",
    "a text serif at one size and its italics",
    "a slab",
    "one width for every letter, as in a ticket or a label",
    "a geometric sans in two weights",
    "letters drawn from the signs of this trade",
    "a wide sans, small and spaced by its own width",
    "a serif with great contrast, large and light",
    "a humanist sans that nobody notices",
  ],
  heading: [
    "what it is and where, as on a sign",
    "only the name",
    "a figure or an hour with its unit",
    "the question the visitor arrives with",
    "an instruction",
    "a caption, as under a photograph",
    "a list of what there is",
    "a whole paragraph that is read as text",
  ],
  answer: [
    "filter or sort what there is",
    "choose between cases, and the page changes",
    "build one of your own, and its price or size answers",
    "write something and get it back finished",
    "move about a large picture, also with buttons",
    "open a piece in its place, and close it",
    "pass over a row and see its picture",
    "find pieces about the site, and get something for all of them",
    "press something and hear it",
    "see two states of one thing, one after the other",
    "nothing but links and fields with well-made states",
  ],
  ending: [
    "the hours and the address, as on a door",
    "nothing: the last piece, and one line with the legal links",
    "the way to the next page, large",
    "who made each thing, as at the end of a book",
    "the contact in very large letters",
    "a table with every page and its facts",
  ],
  density: [
    "dense: much in sight, small and exact",
    "sparse: one thing at a time",
    "dense in one place, empty in the rest",
  ],
};

const HANDS = 3;

/** The values of a list in a random order. `below(n)` answers with a whole number from 0 up to n - 1. */
function shuffled(list, below) {
  const rest = [...list];
  return list.map(() => rest.splice(below(rest.length), 1)[0]);
}

/** Three ways to make a site, with nothing in common between them. */
export function drawHands(below = randomInt) {
  const orders = Object.entries(AXES).map(([axis, values]) => [axis, shuffled(values, below)]);
  return Array.from({ length: HANDS }, (_, hand) =>
    Object.fromEntries(orders.map(([axis, values]) => [axis, values[hand]])),
  );
}

export function drawReport() {
  const hands = drawHands().map((hand) => ({ ...hand, is: STRUCTURES[hand.structure].is }));
  return {
    summary: `Drew ${HANDS} ways to make this site: ${hands.map(({ structure }) => structure).join(", ")}`,
    data: { hands },
    next: [
      "Save this answer beside the site: it is not kept anywhere, and a second draw gives other hands.",
      "Take the one whose structure serves these visitors best, change one value at most, and write it in design.md.",
      "Write its structure in design.structure of site.yaml.",
      "Do not draw again for the same site: the idea that comes instead is the one every site has.",
    ],
  };
}
