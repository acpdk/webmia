/** Attack: tests/e2e/layout.test.js */
/** Chromium cannot capture very tall images in one piece. */
const STRIP_HEIGHT = 4000;
const SHOWN_AT_ONCE = 5;
/** A film or a canvas that never rests must not hold the check. */
const CAPTURE_ATTEMPTS = 5;

/** Only the letters disappear: lines and drawings that share their colour stay. */
const WITHOUT_LETTERS = `
  *, *::before, *::after {
    -webkit-text-fill-color: transparent !important;
    -webkit-text-stroke-color: transparent !important;
    transition: none !important;
  }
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
  const isTransparent = (colour) => /^rgba\(.*, 0\)$|\/ 0\)$/.test(colour);
  /** Letters used as a picture do not count: their words must also be somewhere else, for those who listen. */
  const isMeantToShow = (element) =>
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    !element.closest('[aria-hidden="true"]') &&
    !isTransparent(getComputedStyle(element).webkitTextFillColor);

  /** A box that cuts its text with an ellipsis hides the end on purpose. */
  const isCutShort = (element) => {
    const { textOverflow, webkitLineClamp } = getComputedStyle(element);
    return (
      (textOverflow === "ellipsis" && element.scrollWidth > element.clientWidth) ||
      (webkitLineClamp !== "none" && element.scrollHeight > element.clientHeight)
    );
  };

  const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  /** The colour of the letters as red, green, blue and how solid they are, and the contrast they need. */
  const inkOf = (element) => {
    const { webkitTextFillColor, fontSize, fontWeight } = getComputedStyle(element);
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = webkitTextFillColor;
    canvas.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = canvas.getImageData(0, 0, 1, 1).data;
    let solid = alpha / 255;
    for (let box = element; box; box = box.parentElement) solid *= Number(getComputedStyle(box).opacity);
    const size = Number.parseFloat(fontSize);
    const isLarge = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700);
    const isExempt = element.closest(":disabled, svg") !== null;
    return { ink: [red, green, blue, solid], needs: isExempt ? 0 : isLarge ? 3 : 4.5 };
  };

  const words = [];
  const reversed = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let order = 0, node = walker.nextNode(); node; order += 1, node = walker.nextNode()) {
    if (!isMeantToShow(node.parentElement) || isCutShort(node.parentElement)) {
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
        words.push({ text, order, letters, ...inkOf(node.parentElement) });
      }
    }
  }
  return { words, reversed: [...new Set(reversed)] };
}

/**
 * Runs in the page, with two captures of a strip of it. Tells which letters look the same in both, and
 * measures the contrast of the others with what is behind them, which may be a picture.
 */
async function compareLetters({ captures, top, letters }) {
  const VISIBLE_CHANGE = 24;
  /** A plain background is left to axe, which knows more exceptions. */
  const PLAIN = 0.02;
  /** The box of a letter is taller than its ink, and what touches it above or below is not behind the letter. */
  const EMPTY_EDGE = 0.2;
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
  const linear = (value) => (value <= 10.31475 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4);
  const luminance = ([red, green, blue]) =>
    0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
  const ratio = (one, other) => (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
  /** The contrast with the middle pixel behind a letter and with one of the worst. */
  const contrastOf = ({ x, y, width, height, ink: [red, green, blue, alpha] }) => {
    const ratios = [];
    const lights = [];
    const start = Math.max(0, Math.round(y - top + height * EMPTY_EDGE));
    const end = Math.min(hidden.height, y - top + height * (1 - EMPTY_EDGE));
    for (let row = start; row < end; row += 2) {
      for (let column = Math.round(x); column < x + width; column += 2) {
        const at = (row * hidden.width + column) * 4;
        const behind = hidden.data.subarray(at, at + 3);
        const mixed = [red, green, blue].map((part, index) => part * alpha + behind[index] * (1 - alpha));
        const light = luminance(behind);
        lights.push(light);
        ratios.push(ratio(luminance(mixed), light));
      }
    }
    const sorted = (values) => values.sort((one, other) => one - other);
    const at = (values, share) => values[Math.floor((values.length - 1) * share)];
    sorted(lights);
    sorted(ratios);
    return {
      isPlain: at(lights, 0.95) - at(lights, 0.05) < PLAIN,
      middle: at(ratios, 0.5),
      worst: at(ratios, 0.1),
    };
  };
  const inside = letters.filter((letter) => letter.x >= 0 && letter.x + letter.width <= shown.width);
  const unchanged = inside.filter(isUnchanged);
  const faint = inside
    .filter((letter) => !unchanged.includes(letter))
    .map((letter) => ({ ...letter, ...contrastOf(letter) }))
    .filter(({ isPlain, worst, needs }) => !isPlain && worst < needs);
  return { unchanged, faint };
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

/** Right after a scroll, Chromium can capture a page with drawings still to paint: waits for two alike. */
async function steadyCapture(page, options) {
  let last = await page.screenshot(options);
  for (let attempt = 1; attempt < CAPTURE_ATTEMPTS; attempt += 1) {
    const next = await page.screenshot(options);
    if (next.equals(last)) {
      break;
    }
    last = next;
  }
  return last;
}

/** Captures the page with and without its letters, to compare them. */
async function compareInk(page, { top, letters, ...capture }) {
  const options = { ...capture, animations: "disabled", scale: "css" };
  const shown = await steadyCapture(page, options);
  await page.evaluate(hideLetters, WITHOUT_LETTERS);
  const hidden = await steadyCapture(page, options);
  await page.evaluate(() => document.adoptedStyleSheets.pop());
  const captures = [shown, hidden].map((image) => image.toString("base64"));
  return page.evaluate(compareLetters, { captures, top, letters });
}

/** The letters that may be covered, and those that a picture behind makes hard to read. */
async function suspectsInPage(page, letters) {
  const { width, height } = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
  }));
  const suspects = [];
  const faint = [];
  for (let top = 0; top < height; top += STRIP_HEIGHT) {
    const inStrip = letters.filter(({ y, height: tall }) => {
      const middle = y + tall / 2;
      return middle >= top && middle < top + STRIP_HEIGHT;
    });
    if (inStrip.length > 0) {
      const clip = { x: 0, y: top, width, height: Math.min(STRIP_HEIGHT, height - top) };
      const found = await compareInk(page, { top, letters: inStrip, clip, fullPage: true });
      suspects.push(...found.unchanged);
      faint.push(...found.faint);
    }
  }
  const reallyThere = (found) => page.evaluate(lettersUnderSomething, found);
  return { suspects: await reallyThere(suspects), faint: await reallyThere(faint) };
}

/**
 * A bar fixed to the screen crosses a letter only at one point of the scroll: looks again in the middle, and keeps
 * those that are still `unchanged` or `faint` there.
 */
async function stillInMiddle(page, suspects, kind) {
  const { height } = page.viewportSize();
  const kept = [];
  for (let rest = suspects; rest.length > 0; ) {
    const [first] = rest;
    const top = await page.evaluate((y) => {
      scrollTo({ top: y - innerHeight / 2, behavior: "instant" });
      return scrollY;
    }, first.y);
    const isInMiddle = (letter) =>
      letter === first ||
      (letter.y >= top + height / 3 && letter.y + letter.height <= top + (height * 2) / 3);
    const found = await compareInk(page, { top, letters: rest.filter(isInMiddle) });
    kept.push(...found[kind]);
    rest = rest.filter((letter) => !isInMiddle(letter));
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  return kept;
}

/** Compares the page with and without its letters: where nothing changes, nobody can read them. */
async function unreadableWords(page, words) {
  const letters = words.flatMap((word, index) =>
    word.letters.map((letter) => ({
      ...letter,
      word: index,
      order: word.order,
      ink: word.ink,
      needs: word.needs,
    })),
  );
  const found = await suspectsInPage(page, letters);
  const covered = await stillInMiddle(page, found.suspects, "unchanged");
  const faint = await stillInMiddle(page, found.faint, "faint");
  const textOf = (chosen) => [...new Set(chosen.map((letter) => words[letter.word].text))];
  const lost = textOf(faint.filter(({ middle, needs }) => middle < needs));
  return { covered: textOf(covered), lost, busy: textOf(faint).filter((text) => !lost.includes(text)) };
}

/** Runs in the page. Tells if a box as large as the screen scrolls instead of the page. */
function scrollsInside() {
  return [...document.body.querySelectorAll("*")].some(
    (element) =>
      element.clientHeight >= innerHeight * 0.9 &&
      element.clientWidth >= innerWidth * 0.9 &&
      element.scrollHeight > element.clientHeight * 1.2 &&
      /auto|scroll/.test(getComputedStyle(element).overflowY),
  );
}

/**
 * Runs in the page. Finds what can be pressed and is off the page or has something else on top. A link to
 * skip the menu may wait outside until it has the focus, or be cut out of the page, and then it is in no
 * stack of elements.
 */
function coveredControls() {
  const controls = document.querySelectorAll("a[href], button, input, select, textarea, summary");
  const names = [];
  /** Bringing a control into sight also moves the boxes that scroll, and the captures come later. */
  const scrolled = [...document.body.querySelectorAll("*")]
    .filter(
      ({ scrollWidth, clientWidth, scrollHeight, clientHeight }) =>
        scrollWidth > clientWidth || scrollHeight > clientHeight,
    )
    .map((box) => [box, box.scrollLeft, box.scrollTop]);
  /** The smallest target that WCAG 2.2 accepts. */
  const SMALLEST = 24;
  /** The centre of the part on the screen, or nothing when that part is too small to press. */
  const centreOf = (control) => {
    control.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    /** A link in a sentence can take two lines, and the centre of both is outside of it. */
    const [box = new DOMRect()] = control.getClientRects();
    const [left, top] = [Math.max(0, box.left), Math.max(0, box.top)];
    const [right, bottom] = [Math.min(innerWidth, box.right), Math.min(innerHeight, box.bottom)];
    const isEnough = (visible, whole) => visible >= Math.min(SMALLEST, whole) - 1;
    return isEnough(right - left, box.width) && isEnough(bottom - top, box.height)
      ? [(left + right) / 2, (top + bottom) / 2]
      : undefined;
  };
  for (const control of controls) {
    if (!control.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      continue;
    }
    let centre = centreOf(control);
    if (!centre) {
      control.focus();
      centre = centreOf(control);
      control.blur();
    }
    const stack = centre ? document.elementsFromPoint(...centre) : [];
    const [first] = stack;
    const label = first?.closest("label");
    const answers =
      control.contains(first) || first?.contains(control) || (label && label === control.closest("label"));
    if (!centre || (stack.includes(control) && !answers)) {
      names.push(
        (control.textContent.trim() || control.getAttribute("aria-label") || control.tagName).slice(0, 40),
      );
    }
  }
  for (const [box, left, top] of scrolled) box.scrollTo({ left, top, behavior: "instant" });
  scrollTo({ top: 0, behavior: "instant" });
  return names;
}

/** Runs in the page. How much wider than the screen it is, and the element that sticks out the most. */
function overflowInPage() {
  const { scrollWidth, clientWidth } = document.documentElement;
  const isClipped = (element) => {
    for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
      if (getComputedStyle(box).overflowX !== "visible") {
        return true;
      }
    }
    return false;
  };
  const excess = scrollWidth - clientWidth;
  let widest = { beyond: 0, name: "" };
  for (const element of excess > 0 ? document.body.querySelectorAll("*") : []) {
    const { left, right } = element.getBoundingClientRect();
    const beyond = document.dir === "rtl" ? -left : right - clientWidth;
    if (beyond > widest.beyond && !isClipped(element)) {
      const name = [element.localName, ...element.classList].join(".");
      widest = { beyond, name };
    }
  }
  return { excess, culprit: widest.name };
}

/** Checks the page at its present width: nothing sticks out, is covered or reads backwards. */
export async function layoutProblems(address, page) {
  const { width } = page.viewportSize();
  const { excess, culprit } = await page.evaluate(overflowInPage);
  const { words, reversed } = await page.evaluate(readWords);
  const { covered, lost, busy } = await unreadableWords(page, words);
  const listed = (found) => found.slice(0, SHOWN_AT_ONCE).join(", ");
  const blocked = await page.evaluate(coveredControls);
  return [
    ...(excess > 0
      ? [
          error(
            "overflow",
            address,
            `is ${excess} px wider than the screen at ${width} px${culprit && `, because of <${culprit}>`}`,
          ),
        ]
      : []),
    ...(covered.length > 0
      ? [
          error(
            "covered-text",
            address,
            `${covered.length} word(s) cannot be read at ${width} px: ${listed(covered)}`,
          ),
        ]
      : []),
    ...(lost.length > 0
      ? [
          error(
            "weak-contrast",
            address,
            `${lost.length} word(s) hardly differ from the picture behind them at ${width} px: ${listed(lost)}`,
          ),
        ]
      : []),
    ...(busy.length > 0
      ? [
          {
            rule: "busy-background",
            level: "warning",
            page: address,
            detail: `${busy.length} word(s) cross a part of the picture where they are lost at ${width} px: ${listed(busy)}`,
          },
        ]
      : []),
    ...((await page.evaluate(scrollsInside))
      ? [
          {
            rule: "inner-scroll",
            level: "warning",
            page: address,
            detail: `scrolls inside a box at ${width} px, so only what shows first was checked: let the page scroll`,
          },
        ]
      : []),
    ...blocked
      .slice(0, SHOWN_AT_ONCE)
      .map((name) =>
        error(
          "covered-control",
          address,
          `"${name}" cannot be pressed at ${width} px: it is off the page or under something`,
        ),
      ),
    ...reversed.map((phone) => error("reversed-number", address, `shows ${phone} backwards`)),
  ];
}
