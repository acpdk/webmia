// Chromium cannot capture very tall images in one piece.
const STRIP_HEIGHT = 4000;
const MAX_REPORTED = 5;

// Only the letters disappear: lines and drawings that share their colour stay.
const WITHOUT_LETTERS = `
  *, *::before, *::after { -webkit-text-fill-color: transparent !important; transition: none !important; }
  svg text, svg text * { fill: transparent !important; stroke: transparent !important; }`;

const error = (rule, page, detail) => ({ rule, level: "error", page, detail });

/** Runs in the page. Finds each word, with the place of its letters, and numbers that read backwards. */
function readWords() {
  const PHONE = /\+?\p{Nd}[\p{Nd}\s().-]{5,}\p{Nd}/gu;
  const range = document.createRange();
  const placeOf = (node, start, end) => {
    range.setStart(node, start);
    range.setEnd(node, end);
    const { left, top, width, height } = range.getBoundingClientRect();
    return { x: left + scrollX, y: top + scrollY, width, height };
  };
  const isTransparent = (colour) => /^rgba\(.*, 0\)$/.test(colour);
  const isMeantToShow = (element) =>
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    !isTransparent(getComputedStyle(element).webkitTextFillColor);

  const words = [];
  const reversed = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let order = 0, node = walker.nextNode(); node; order += 1, node = walker.nextNode()) {
    if (!isMeantToShow(node.parentElement)) {
      continue;
    }
    for (const { 0: phone, index } of node.data.matchAll(PHONE)) {
      const first = placeOf(node, index, index + 1);
      const last = placeOf(node, index + phone.length - 1, index + phone.length);
      const isPhone = phone.startsWith("+") || node.parentElement.closest('a[href^="tel:"]');
      if (isPhone && Math.abs(first.y - last.y) < first.height / 2 && first.x > last.x) {
        reversed.push(phone);
      }
    }
    for (const { 0: text, index } of node.data.matchAll(/\S+/g)) {
      const letters = [...text.matchAll(/[\p{L}\p{N}]/gu)]
        .map((letter) => placeOf(node, index + letter.index, index + letter.index + letter[0].length))
        .filter(({ width, height }) => width >= 2 && height >= 2);
      if (letters.length > 0) {
        words.push({ text, order, letters });
      }
    }
  }
  return { words, reversed: [...new Set(reversed)] };
}

/** Runs in the page. Tells which letters look the same in two captures of a strip of the page. */
async function unchangedLetters({ captures, top, letters }) {
  const VISIBLE_CHANGE = 24;
  const [shown, hidden] = await Promise.all(
    captures.map(async (capture) => {
      const bytes = Uint8Array.from(atob(capture), (character) => character.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      canvas.drawImage(bitmap, 0, 0);
      return canvas.getImageData(0, 0, bitmap.width, bitmap.height);
    }),
  );
  const isUnchanged = ({ x, y, width, height }) => {
    const [left, right] = [Math.floor(x), Math.ceil(x + width)];
    const [start, end] = [
      Math.max(0, Math.floor(y - top)),
      Math.min(shown.height, Math.ceil(y - top + height)),
    ];
    for (let row = start; row < end; row += 1) {
      for (let at = (row * shown.width + left) * 4; at < (row * shown.width + right) * 4; at += 1) {
        if (Math.abs(shown.data[at] - hidden.data[at]) >= VISIBLE_CHANGE) {
          return false;
        }
      }
    }
    return true;
  };
  return letters
    .filter((letter) => letter.x >= 0 && letter.x + letter.width <= shown.width)
    .filter(isUnchanged);
}

/**
 * Runs in the page. Keeps the letters that are really there, under something: those of a closed menu or
 * a hidden link are cut out of the page, so nothing answers for them at their place.
 */
function lettersUnderSomething(letters) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync("* { pointer-events: auto !important; }");
  document.adoptedStyleSheets.push(sheet);
  const parents = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    parents.push(walker.currentNode.parentElement);
  }
  const found = letters.filter(({ x, y, width, height, order }) => {
    scrollTo({ top: y - innerHeight / 2, behavior: "instant" });
    const [left, top] = [x + width / 2 - scrollX, y + height / 2 - scrollY];
    return document.elementsFromPoint(left, top).includes(parents[order]);
  });
  document.adoptedStyleSheets.pop();
  scrollTo({ top: 0, behavior: "instant" });
  return found;
}

/** Runs in the page. An adopted sheet, because the security policy blocks a style element. */
function hideLetters(styles) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  document.adoptedStyleSheets.push(sheet);
}

/** Compares the page with and without its letters: where nothing changes, nobody can read them. */
async function coveredWords(page, words) {
  const { width, height } = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
  }));
  const letters = words.flatMap((word, index) =>
    word.letters.map((letter) => ({ ...letter, word: index, order: word.order })),
  );
  const unseen = [];
  for (let top = 0; top < height; top += STRIP_HEIGHT) {
    const inStrip = letters.filter(({ y, height: tall }) => {
      const middle = y + tall / 2;
      return middle >= top && middle < top + STRIP_HEIGHT;
    });
    if (inStrip.length === 0) {
      continue;
    }
    const clip = { x: 0, y: top, width, height: Math.min(STRIP_HEIGHT, height - top) };
    const options = { clip, fullPage: true, animations: "disabled", scale: "css" };
    const shown = await page.screenshot(options);
    await page.evaluate(hideLetters, WITHOUT_LETTERS);
    const hidden = await page.screenshot(options);
    await page.evaluate(() => document.adoptedStyleSheets.pop());
    const captures = [shown, hidden].map((capture) => capture.toString("base64"));
    unseen.push(...(await page.evaluate(unchangedLetters, { captures, top, letters: inStrip })));
  }
  const covered = await page.evaluate(lettersUnderSomething, unseen);
  return [...new Set(covered.map((letter) => words[letter.word].text))];
}

/** Checks the page at its present width: nothing sticks out, is covered or reads backwards. */
export async function layoutProblems(address, page) {
  const { width } = page.viewportSize();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  const { words, reversed } = await page.evaluate(readWords);
  const covered = await coveredWords(page, words);
  const listed = covered.slice(0, MAX_REPORTED).join(", ");
  return [
    ...(overflow > 0
      ? [error("overflow", address, `is ${overflow} px wider than the screen at ${width} px`)]
      : []),
    ...(covered.length > 0
      ? [error("covered-text", address, `${covered.length} word(s) cannot be read at ${width} px: ${listed}`)]
      : []),
    ...reversed.map((phone) => error("reversed-number", address, `shows ${phone} backwards`)),
  ];
}
