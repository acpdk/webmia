/** Attack: tests/fuzz/pages.test.js */
/** This project's own limit: below it, the first screen reads as a page of text. */
const PICTURE_SHARE = 0.2;

const DRAFT_TOKENS = /--draft\s*:/;

const withoutComments = (css) => css.toString("utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The template marks what must be designed, so that no two sites go online with the same frame. */
export function draftProblems({ pages, contents, preview }) {
  const level = preview ? "warning" : "error";
  const parts = [...pages].flatMap(([page, document]) =>
    document.elements
      .filter(({ attrs }) => attrs["data-draft"] !== undefined)
      .map(({ name }) => ({
        page,
        detail: `<${name}> is still the template's: design it, then delete data-draft`,
      })),
  );
  const styles = [...contents]
    .filter(([path, content]) => path.endsWith(".css") && DRAFT_TOKENS.test(withoutComments(content)))
    .map(([path]) => ({
      page: `/${path}`,
      detail: "tokens.css is still the template's: set every value, then delete --draft",
    }));
  return [...parts, ...styles].map((problem) => ({ rule: "draft", level, ...problem }));
}

/** Runs in the page. The share of the first screen that shows a picture, in points of a grid. */
function pictureShare() {
  const STEPS = 24;
  const SMALLEST = 120;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync("* { pointer-events: auto !important; }");
  document.adoptedStyleSheets.push(sheet);
  const styles = (element) =>
    [null, "::before", "::after"]
      .map((part) => getComputedStyle(element, part))
      .filter(({ content }, at) => at === 0 || content !== "none");
  const isFaint = (element) => !element.checkVisibility({ opacityProperty: true });
  /** A texture that repeats is a surface, not a picture. */
  const hasPicture = ({ backgroundImage, backgroundRepeat }) =>
    backgroundImage.includes("url(") && !/^(?:repeat|round|space)/.test(backgroundRepeat);
  const isPicture = (element) =>
    ["IMG", "VIDEO", "CANVAS"].includes(element.tagName) || styles(element).some(hasPicture);
  const isOpaque = (element) =>
    !/^rgba\(.*, 0(?:\.\d+)?\)$|\/ 0(?:\.\d+)?\)$/.test(getComputedStyle(element).backgroundColor);
  /** The empty parts of a drawing answer to no point, so the whole box of a large one counts. */
  const drawings = [...document.querySelectorAll("svg:not(svg svg)")]
    .filter((drawing) => !isFaint(drawing))
    .map((drawing) => drawing.getBoundingClientRect())
    .filter(({ width, height }) => width >= SMALLEST && height >= SMALLEST);
  const showsPicture = (x, y) => {
    for (const element of document.elementsFromPoint(x, y).filter((candidate) => !isFaint(candidate))) {
      if (isPicture(element)) return true;
      if (isOpaque(element) && element !== document.body && element !== document.documentElement) break;
    }
    return drawings.some((box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom);
  };
  let found = 0;
  for (let row = 0; row < STEPS; row += 1) {
    for (let column = 0; column < STEPS; column += 1) {
      const [x, y] = [((column + 0.5) * innerWidth) / STEPS, ((row + 0.5) * innerHeight) / STEPS];
      found += showsPicture(x, y) ? 1 : 0;
    }
  }
  document.adoptedStyleSheets.pop();
  return found / STEPS ** 2;
}

/** A home page opens with something to look at, unless site.yaml says that it is only letters or opens with a use, a list or words. */
export async function firstScreenProblems(page, browserPage, level) {
  const { width } = browserPage.viewportSize();
  const share = await browserPage.evaluate(pictureShare);
  if (share >= PICTURE_SHARE) {
    return [];
  }
  const detail = `pictures fill ${Math.round(share * 100)} % of the first screen at ${width} px; it needs ${PICTURE_SHARE * 100} %, or a design.structure in site.yaml that opens with something else, or design.imagery: type if the user asked for only letters`;
  return [{ rule: "first-screen", level, page, detail }];
}
