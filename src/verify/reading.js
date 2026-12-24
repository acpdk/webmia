/** Attack: tests/e2e/layout.test.js */
const SHOWN_AT_ONCE = 5;

const listed = (found) => [...new Set(found)].slice(0, SHOWN_AT_ONCE).join(", ");

/** Runs in the page. A figure apart from its unit, a word cut in two, and letters that touch each other. */
function brokenPieces() {
  const FIGURE = /\p{Nd}\s(?:€|£|\$|%|°C|°F|mm|cm|km|kg|min|m|g|h|l)(?![\p{L}\p{Nd}])/gu;
  const LARGE = 32;
  const TIGHTEST = -0.045;
  /** These scripts put spaces between words, and do not break them at the end of a line. */
  const LETTERS = /[\p{Script=Latn}\p{Script=Grek}\p{Script=Cyrl}]{2,}|\p{Nd}[\p{Nd}.,:]*\p{Nd}/gu;
  const ENDS_IN_LETTER = /[\p{Script=Latn}\p{Script=Grek}\p{Script=Cyrl}]$/u;
  const STARTS_WITH_LETTER = /^[\p{Script=Latn}\p{Script=Grek}\p{Script=Cyrl}]/u;
  const range = document.createRange();
  const boxOf = (node, at) => {
    range.setStart(node, at);
    range.setEnd(node, at + 1);
    return range.getBoundingClientRect();
  };
  const split = [];
  const tight = [];
  const cut = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!node.data.trim() || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      continue;
    }
    for (const { 0: figure, index } of node.data.matchAll(FIGURE)) {
      const [first, last] = [boxOf(node, index), boxOf(node, index + figure.length - 1)];
      if (first.width > 1 && last.top > first.top + first.height / 2) {
        split.push(node.data.slice(Math.max(0, index - 12), index + figure.length).trim());
      }
    }
    const { fontSize, letterSpacing } = getComputedStyle(element);
    const size = Number.parseFloat(fontSize);
    if (size > LARGE) {
      for (const { 0: word, index } of node.data.matchAll(LETTERS)) {
        const [first, last] = [boxOf(node, index), boxOf(node, index + word.length - 1)];
        if (first.width > 1 && last.top > first.top + first.height / 2) cut.push(word);
      }
    }
    if (size > LARGE && Number.parseFloat(letterSpacing) / size < TIGHTEST) {
      tight.push(node.data.trim().slice(0, 30));
    }
  }
  const glued = [...document.querySelectorAll("main a[href]")]
    .filter((link) => getComputedStyle(link).display === "inline")
    .flatMap((link) => {
      const [before, text, after] = [link.previousSibling, link, link.nextSibling].map((node) =>
        node?.nodeType === Node.TEXT_NODE || node === link ? node.textContent : "",
      );
      const isGlued = (left, right) => ENDS_IN_LETTER.test(left) && STARTS_WITH_LETTER.test(right);
      return isGlued(before, text) || isGlued(text, after) ? [text.trim().slice(0, 30)] : [];
    });
  return { split, tight, cut, glued };
}

/** Runs in the page. Links of the header that this width hides, without a button that shows them. */
function lostLinks() {
  const isSeen = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const hasMenu = [
    ...document.querySelectorAll("header :is([popovertarget], [commandfor], [aria-expanded], summary)"),
  ].some(isSeen);
  const seen = new Set([...document.querySelectorAll("a[href]")].filter(isSeen).map(({ href }) => href));
  return hasMenu
    ? []
    : [...document.querySelectorAll("header a[href]")]
        .filter((link) => !isSeen(link) && !seen.has(link.href))
        .map((link) => link.textContent.trim());
}

/** Runs in the page. Words of a bar that stays, over words that pass behind it with nothing between. */
function mixedLetters() {
  const STEP = 90;
  const LARGEST_BAR = 0.4;
  const SOLID = 0.8;
  const isSeen = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const linesIn = (root) => {
    const found = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (node.data.trim() && isSeen(element) && !element.closest('[aria-hidden="true"]')) {
        range.selectNodeContents(node);
        for (const box of range.getClientRects()) found.push({ box, element, text: node.data.trim() });
      }
    }
    return found;
  };
  const stays = (element) => /fixed|sticky/.test(getComputedStyle(element).position);
  const bars = [...document.querySelectorAll("body *")].filter((element) => {
    const { height } = element.getBoundingClientRect();
    return (
      stays(element) && isSeen(element) && height < innerHeight * LARGEST_BAR && element.textContent.trim()
    );
  });
  const alphaOf = (colour) => {
    const [, alpha] = colour.match(/(?:\/|,[^,]+,[^,]+,)\s*([\d.]+)\)$/) ?? [];
    return alpha === undefined ? 1 : Number(alpha);
  };
  const hides = (element) => {
    const { backgroundColor, backgroundImage, backdropFilter } = getComputedStyle(element);
    return alphaOf(backgroundColor) >= SOLID || backgroundImage !== "none" || backdropFilter.includes("blur");
  };
  const mixed = new Set();
  const end = bars.length > 0 ? document.documentElement.scrollHeight - innerHeight : 0;
  for (let top = STEP; top < end; top += STEP) {
    scrollTo({ top, behavior: "instant" });
    const near = linesIn(document.querySelector("main") ?? document.body);
    for (const bar of bars) {
      for (const { box, text } of linesIn(bar)) {
        const behind = near.find(
          (other) =>
            !bar.contains(other.element) &&
            other.box.left + 3 < box.right &&
            other.box.right > box.left + 3 &&
            other.box.top + 3 < box.bottom &&
            other.box.bottom > box.top + 3,
        );
        if (!behind) continue;
        const stack = document.elementsFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);
        const above = stack.slice(0, Math.max(0, stack.indexOf(behind.element)));
        if (above.length > 0 && !above.some(hides))
          mixed.add(`${text.slice(0, 20)} / ${behind.text.slice(0, 20)}`);
      }
    }
  }
  scrollTo({ top: 0, behavior: "instant" });
  return [...mixed];
}

const warning = (rule, page, detail) => ({ rule, level: "warning", page, detail });

/** Words, figures and letters that break or touch at this width. What is the same at every width is said once. */
export async function pieceProblems(address, page) {
  const { width } = page.viewportSize();
  const { split, tight, cut, glued } = await page.evaluate(brokenPieces);
  return [
    ["split-figure", split, `a figure and its unit are on two lines at ${width} px`],
    ["split-word", cut, `a large word or figure is cut in two at ${width} px`],
    ["tight-letters", tight, "letters under -0.045em apart touch"],
    ["glued-link", glued, "there is no space between a link and the word beside it"],
  ].flatMap(([rule, found, detail]) =>
    found.length > 0 ? [warning(rule, address, `${detail}: ${listed(found)}`)] : [],
  );
}

/** A menu that a phone loses, and a bar whose letters mix with the page: found once for each kind of screen. */
export async function readingProblems(address, page, { isPhone }) {
  const { width } = page.viewportSize();
  const mixed = await page.evaluate(mixedLetters);
  const lost = isPhone ? await page.evaluate(lostLinks) : [];
  return [
    ...(lost.length > 0
      ? [
          {
            rule: "lost-menu",
            level: "error",
            page: address,
            detail: `at ${width} px nothing on the page leads to: ${listed(lost)}. Add a button that opens the menu`,
          },
        ]
      : []),
    ...(mixed.length > 0
      ? [
          warning(
            "mixed-letters",
            address,
            `a bar that stays has text behind its own at ${width} px: ${listed(mixed)}`,
          ),
        ]
      : []),
  ];
}
