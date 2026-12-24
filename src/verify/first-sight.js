/** Attack: tests/e2e/first-sight.test.js */
import { placeOf } from "../business.js";
import { folded, says } from "./document.js";

/** This project's own limit: a few words of a script are a label, more are content. */
const FEW_WORDS = 12;
const SHOWN = 8;

/** Runs in the page. The words, the pictures' names and the ways on that show without scrolling. */
function firstScreen(action) {
  const isSeen = (element) => element?.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const isInside = ({ top, bottom, left, right, width, height }) =>
    width > 1 && height > 1 && bottom > 0 && right > 0 && top < innerHeight && left < innerWidth;
  const range = document.createRange();
  const words = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    range.selectNodeContents(node);
    if (node.data.trim() && isSeen(node.parentElement) && [...range.getClientRects()].some(isInside)) {
      words.push(node.data);
    }
  }
  const shown = (selector) =>
    [...document.querySelectorAll(selector)].filter(
      (element) => isSeen(element) && isInside(element.getBoundingClientRect()),
    );
  const names = shown("img[alt], svg[aria-label]").map(
    (picture) => picture.getAttribute("alt") ?? picture.getAttribute("aria-label"),
  );
  const goal = new URL(action, location.href);
  const isGoal = (link) => link.protocol === goal.protocol && link.pathname === goal.pathname;
  const ways = [
    ...shown("main :is(a[href], button, input, select, summary)"),
    ...shown("main label").filter((label) => label.control),
    ...shown("a[href]").filter(isGoal),
  ];
  return { text: [...words, ...names].join(" "), hasWay: ways.length > 0 };
}

/** On a phone and without scrolling: what this is, where it is and what to do. */
export async function firstSightProblems(address, page, { business, action }) {
  const { text, hasWay } = await page.evaluate(firstScreen, action);
  const place = placeOf(business);
  const missing = [
    ...(business && !says(text, business.trade) ? [`what it is ("${business.trade}")`] : []),
    ...(place && !says(text, place) ? [`where it is ("${place}")`] : []),
    ...(hasWay ? [] : ["anything to do"]),
  ];
  const { width } = page.viewportSize();
  const detail = `the first screen at ${width} px does not show ${missing.join(", nor ")}`;
  return missing.length === 0 ? [] : [{ rule: "first-sight", level: "warning", page: address, detail }];
}

/**
 * What only a script writes is missing for whoever reads the page without running it: many search robots, and
 * people whose script did not arrive. `html` is the file as it is sent.
 */
export async function scriptedTextProblems(address, page, { html, language }) {
  const shown = await page.locator("body").innerText();
  const sent = folded(html.elements.find(({ name }) => name === "body")?.text ?? "");
  const segments = new Intl.Segmenter(language, { granularity: "word" }).segment(shown);
  const words = [...segments].filter(({ isWordLike, segment }) => isWordLike && /\p{L}{2}/u.test(segment));
  const added = [...new Set(words.map(({ segment }) => segment))].filter(
    (word) => !sent.includes(folded(word)),
  );
  const detail = `${added.length} different words exist only once a script has run, such as: ${added.slice(0, SHOWN).join(", ")}`;
  return added.length > FEW_WORDS ? [{ rule: "scripted-text", level: "warning", page: address, detail }] : [];
}
