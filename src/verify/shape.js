/** Attack: tests/e2e/shape.test.js */
const SHOWN_AT_ONCE = 5;

const listed = (found) => [...new Set(found)].slice(0, SHOWN_AT_ONCE).join(", ");

/** Runs in the page. Lines of text over other lines, which nobody can read although both are there. */
function crossedLines() {
  /** The box of a line is taller than its letters: only the band where every letter has ink counts. */
  const INK = 0.32;
  const SMALLEST = 3;
  const isSeen = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const canStay = new Map();
  /** What stays on the screen passes over the page on purpose, and what is hidden from listeners is a picture. */
  const isApart = (element) => {
    if (!element || element === document.body) return false;
    if (!canStay.has(element)) {
      const { position, clipPath, transform, rotate } = getComputedStyle(element);
      const isOut =
        /fixed|sticky/.test(position) ||
        clipPath !== "none" ||
        transform !== "none" ||
        rotate !== "none" ||
        element.matches('[aria-hidden="true"], svg');
      canStay.set(element, isOut || isApart(element.parentElement));
    }
    return canStay.get(element);
  };
  /** The part of a line that its scrolling or clipping boxes let see. */
  const seenPart = (box, element) => {
    let { left, right, top, bottom } = box;
    for (let around = element; around && around !== document.body; around = around.parentElement) {
      if (getComputedStyle(around).overflow === "visible") continue;
      const limit = around.getBoundingClientRect();
      left = Math.max(left, limit.left);
      right = Math.min(right, limit.right);
      top = Math.max(top, limit.top);
      bottom = Math.min(bottom, limit.bottom);
    }
    return { left, right, top, bottom };
  };
  const lines = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!node.data.trim() || !isSeen(element) || isApart(element)) continue;
    const size = Number.parseFloat(getComputedStyle(element).fontSize);
    range.selectNodeContents(node);
    for (const box of range.getClientRects()) {
      const middle = (box.top + box.bottom) / 2;
      const ink = { left: box.left, right: box.right, top: middle - size * INK, bottom: middle + size * INK };
      const { left, right, top, bottom } = seenPart(ink, element);
      if (right - left > SMALLEST && bottom - top > SMALLEST) {
        lines.push({ node, left, right, top, bottom, text: node.data.trim().slice(0, 24) });
      }
    }
  }
  lines.sort((one, other) => one.top - other.top);
  const crossed = [];
  for (const [at, line] of lines.entries()) {
    for (let next = at + 1; next < lines.length && lines[next].top < line.bottom - SMALLEST; next += 1) {
      const other = lines[next];
      const isBeside = other.left > line.right - SMALLEST || other.right < line.left + SMALLEST;
      if (other.node !== line.node && !isBeside) crossed.push(`"${line.text}" and "${other.text}"`);
    }
  }
  return crossed;
}

/** Runs in the page. Pictures that have arrived and take no room, as when a grid gives them no height. */
function lostPictures() {
  return [...document.images]
    .filter((image) => image.naturalWidth > 2 && image.checkVisibility({ visibilityProperty: true }))
    .filter((image) => image.clientWidth < 2 || image.clientHeight < 2)
    .map((image) => image.alt || new URL(image.currentSrc).pathname.split("/").pop());
}

/** Runs in the page. The first heading, when people have to scroll to know which page this is. */
function lateHeading() {
  const heading = document.querySelector("h1");
  const isLate =
    heading?.checkVisibility() && heading.getBoundingClientRect().top + scrollY > innerHeight * 0.9;
  return isLate ? [heading.textContent.trim().slice(0, 40)] : [];
}

/** Runs in the page. Names and buttons of the header that take more than one line. */
function brokenLabels() {
  const range = document.createRange();
  return [...document.querySelectorAll("header :is(a, button)")]
    .filter((label) => label.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    .filter((label) => {
      range.selectNodeContents(label);
      const size = Number.parseFloat(getComputedStyle(label).fontSize);
      const tops = [...range.getClientRects()].filter(({ width }) => width > 1).map(({ top }) => top);
      return tops.length > 1 && Math.max(...tops) - Math.min(...tops) > size * 0.8;
    })
    .map((label) => label.textContent.trim().slice(0, 30));
}

/**
 * Runs in the page. The large areas of a desktop with nothing in them, each with the heading it is near.
 * Marks on a sheet of squares what is taken by words, pictures and controls, and looks for free rectangles.
 */
function emptyAreas({ widest, tallest, share }) {
  const SQUARE = 20;
  const DRAWN = 120;
  const main = document.querySelector("main");
  if (!main) return [];
  const frame = main.getBoundingClientRect();
  const columns = Math.floor(innerWidth / SQUARE);
  const rows = Math.ceil(frame.height / SQUARE);
  const taken = Array.from({ length: rows }, () => new Uint8Array(columns));
  const mark = ({ left, right, top, bottom }) => {
    const [first, last] = [Math.floor((top - frame.top) / SQUARE), Math.ceil((bottom - frame.top) / SQUARE)];
    for (let row = Math.max(0, first); row < Math.min(rows, last); row += 1) {
      taken[row].fill(1, Math.max(0, Math.floor(left / SQUARE)), Math.max(0, Math.ceil(right / SQUARE)));
    }
  };
  const isSeen = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const range = document.createRange();
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  const colourOf = (element) => getComputedStyle(element).backgroundColor;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.data.trim() || !isSeen(node.parentElement)) continue;
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) mark(box);
      continue;
    }
    if (!isSeen(node)) continue;
    const parts = [null, "::before", "::after"].map((part) => getComputedStyle(node, part));
    const isPicture =
      node.matches("img, svg, canvas, video, input, select, textarea, button") ||
      parts.some(({ backgroundImage }) => backgroundImage !== "none");
    /** Letters as large as a picture can come from a style, and those have no box of their own to ask for. */
    const hasDrawnWord = parts
      .slice(1)
      .some(({ content, fontSize }) => content.startsWith('"') && Number.parseFloat(fontSize) > DRAWN);
    const own = node.getBoundingClientRect();
    /** What stays while the rest scrolls goes down to the end of the box around it. */
    const stays = getComputedStyle(node).position === "sticky";
    const box = stays ? { ...own.toJSON(), bottom: node.parentElement.getBoundingClientRect().bottom } : own;
    /** A coloured card is something; a coloured band from edge to edge is only a background. */
    const isCard =
      box.width < innerWidth * 0.95 &&
      !/, 0\)$/.test(colourOf(node)) &&
      colourOf(node) !== colourOf(node.parentElement);
    if (stays || isPicture || hasDrawnWord || (isCard && box.height < innerHeight * 0.6)) mark(box);
  }
  const headings = [...main.querySelectorAll("h1, h2, h3")].filter(isSeen).map((heading) => ({
    top: heading.getBoundingClientRect().top - frame.top,
    text: heading.textContent.trim().slice(0, 40),
  }));
  const found = [];
  const largest = () => {
    const heights = new Array(columns + 1).fill(0);
    let best = { area: 0 };
    for (let row = 0; row < rows; row += 1) {
      const open = [];
      for (let column = 0; column <= columns; column += 1) {
        heights[column] = column < columns && !taken[row][column] ? heights[column] + 1 : 0;
        while (open.length > 0 && heights[open.at(-1)] >= heights[column]) {
          const height = heights[open.pop()];
          const start = open.length > 0 ? open.at(-1) + 1 : 0;
          const area = height * (column - start);
          const fits =
            (column - start) * SQUARE >= innerWidth * widest && height * SQUARE >= innerHeight * tallest;
          if (fits && area > best.area) best = { area, start, end: column, top: row - height + 1, height };
        }
        open.push(column);
      }
    }
    return best;
  };
  for (let best = largest(); best.area * SQUARE ** 2 >= share * innerWidth * innerHeight; best = largest()) {
    const middle = (best.top + best.height / 2) * SQUARE;
    const near = headings.filter(({ top }) => top <= middle).at(-1) ?? headings[0];
    const down = Math.round(best.top * SQUARE + frame.top + scrollY);
    const size = `${(best.end - best.start) * SQUARE} by ${best.height * SQUARE} px`;
    const place = `${best.start * SQUARE} px from the left and ${down} px down`;
    found.push(`${size}, ${place}${near ? `, after "${near.text}"` : ""}`);
    for (let row = best.top; row < best.top + best.height; row += 1) taken[row].fill(1, best.start, best.end);
  }
  return found;
}

/** This project's own limits, set by looking at finished sites: smaller gaps read as air. */
const EMPTY = { widest: 0.4, tallest: 0.47, share: 0.18 };
const DESKTOP = 1440;
/** Time for a picture or a figure to follow its control. */
const SETTLE = 400;

/** What is misplaced at this width: text over text, a picture without room, a heading too far down. */
export async function shapeProblems(address, page) {
  const { width } = page.viewportSize();
  const problem = (rule, level, found, detail) =>
    found.length > 0 ? [{ rule, level, page: address, detail: `${detail}: ${listed(found)}` }] : [];
  const crossed = await page.evaluate(crossedLines);
  const lost = await page.evaluate(lostPictures);
  const late = await page.evaluate(lateHeading);
  const broken = [360, DESKTOP].includes(width) ? await page.evaluate(brokenLabels) : [];
  const empty = width === DESKTOP ? await page.evaluate(emptyAreas, EMPTY) : [];
  return [
    ...problem("crossed-text", "error", crossed, `lines of text lie over others at ${width} px`),
    ...problem("lost-picture", "error", lost, `a picture takes no room at ${width} px`),
    ...problem("late-heading", "warning", late, `the main heading is under the first screen at ${width} px`),
    ...problem("broken-label", "warning", broken, `the header breaks a name or a button at ${width} px`),
    ...problem("empty-area", "warning", empty, `large areas with nothing in them at ${width} px`),
  ];
}

/** Runs in the page. Takes every control of the page to one end, as a visitor can, and opens what is folded. */
function moveControls(end) {
  const isSeen = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const main = document.querySelector("main") ?? document.body;
  const pick = (list) => (end === "first" ? list[0] : list.at(-1));
  const tell = (control) => {
    for (const name of ["input", "change"]) control.dispatchEvent(new Event(name, { bubbles: true }));
  };
  let moved;
  for (const folded of main.querySelectorAll("details:not([open])")) {
    folded.open = true;
    moved ??= folded;
  }
  for (const box of main.querySelectorAll('input[type="checkbox"]:not(:disabled)')) {
    if (box.checked !== (end === "last")) box.click();
    moved ??= box;
  }
  for (const range of main.querySelectorAll('input[type="range"]:not(:disabled)')) {
    if (!isSeen(range)) continue;
    range.value = end === "first" ? range.min || "0" : range.max || "100";
    tell(range);
    moved ??= range;
  }
  const radios = [...main.querySelectorAll('input[type="radio"]:not(:disabled)')];
  for (const name of new Set(radios.map((radio) => radio.name))) {
    const chosen = pick(radios.filter((radio) => radio.name === name));
    if (!chosen.checked) chosen.click();
    moved ??= chosen;
  }
  for (const list of main.querySelectorAll("select:not(:disabled)")) {
    list.selectedIndex = end === "first" ? 0 : list.options.length - 1;
    tell(list);
    moved ??= list;
  }
  moved?.scrollIntoView({ block: "center", behavior: "instant" });
  return moved !== undefined || main.querySelector("details") !== null;
}

/**
 * Looks again with the controls at each end: a page is seen in every position, not only in the first one.
 * `look` answers with the problems of the page as it is, and `known` has those already found.
 */
export async function movedProblems(page, { look, screens, known, ready }) {
  const seen = new Set(known.map(({ rule, detail }) => rule + detail));
  const isNew = ({ rule, detail }) => rule !== "empty-area" && !seen.has(rule + detail);
  const problems = [];
  for (const end of ["first", "last"]) {
    if (!(await page.evaluate(moveControls, end))) break;
    await page.waitForTimeout(SETTLE);
    await ready(page);
    await page.screenshot({ path: `${screens}-moved-${end}.png` });
    /** A bar that stays would be measured over whatever is under it here. */
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const at = `(controls at the ${end} position)`;
    const found = (await look()).filter(isNew);
    problems.push(...found.map((problem) => ({ ...problem, detail: `${problem.detail} ${at}` })));
  }
  return problems;
}
