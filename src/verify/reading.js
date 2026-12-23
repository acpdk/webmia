const MAX_REPORTED = 5;

const listed = (found) => [...new Set(found)].slice(0, MAX_REPORTED).join(", ");

/** Runs in the page. A figure apart from its unit, and letters so tight that they touch. */
function brokenPieces() {
  const FIGURE = /\p{Nd}\s(?:€|£|\$|%|°C|°F|mm|cm|km|kg|min|m|g|h|l)(?![\p{L}\p{Nd}])/gu;
  const LARGE = 32;
  const TIGHTEST = -0.045;
  const range = document.createRange();
  const boxOf = (node, at) => {
    range.setStart(node, at);
    range.setEnd(node, at + 1);
    return range.getBoundingClientRect();
  };
  const split = [];
  const tight = [];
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
    if (size > LARGE && Number.parseFloat(letterSpacing) / size < TIGHTEST) {
      tight.push(node.data.trim().slice(0, 30));
    }
  }
  return { split, tight };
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

/** What reads badly although it can be read: found once for each kind of screen. */
export async function readingProblems(address, page, { isPhone }) {
  const { width } = page.viewportSize();
  const { split, tight } = await page.evaluate(brokenPieces);
  const mixed = await page.evaluate(mixedLetters);
  const lost = isPhone ? await page.evaluate(lostLinks) : [];
  const warning = (rule, detail) => ({ rule, level: "warning", page: address, detail });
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
            `a bar that stays has text behind its own at ${width} px: ${listed(mixed)}`,
          ),
        ]
      : []),
    ...(split.length > 0
      ? [warning("split-figure", `a figure and its unit are on two lines at ${width} px: ${listed(split)}`)]
      : []),
    ...(tight.length > 0
      ? [warning("tight-letters", `letters under -0.045em apart touch at ${width} px: ${listed(tight)}`)]
      : []),
  ];
}
