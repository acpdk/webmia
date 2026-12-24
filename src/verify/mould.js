/** Attack: tests/e2e/mould.test.js */
/** This project's own limit, set by measuring finished sites that people found alike. */
const TOO_MANY = 5;

/** Runs in the page. The habits of a page made by default that this one has. */
function habitsInPage() {
  const LARGE_LIST = 3;
  const SCENES = 6;
  const isSeen = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  /** How light a colour is, from 0 to 1, or nothing when it lets see through. */
  const lightOf = (element) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = getComputedStyle(element).backgroundColor;
    canvas.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = canvas.getImageData(0, 0, 1, 1).data;
    return alpha < 128 ? undefined : (0.3 * red + 0.6 * green + 0.1 * blue) / 255;
  };
  const isButton = (element) =>
    isSeen(element) && lightOf(element) !== undefined && element.clientHeight > 28;
  const boxOf = (element) => element.getBoundingClientRect();
  const main = document.querySelector("main") ?? document.body;
  const header = document.querySelector("header");
  const footer = [...document.querySelectorAll("footer")].at(-1);
  const buttons = [...main.querySelectorAll("a, button")].filter(isButton);
  const heading = main.querySelector("h1");
  const isRow = header && boxOf(header).width > innerWidth * 0.8 && boxOf(header).height < innerHeight * 0.25;

  /** Scenes are looked for under the element that holds more than one. */
  let stack = main;
  while (stack.children.length === 1) stack = stack.children[0];
  const scenes = [...stack.children].filter(
    (scene) =>
      isSeen(scene) && boxOf(scene).width > innerWidth * 0.8 && boxOf(scene).height > innerHeight * 0.25,
  );
  const isHalved = (scene) => {
    const words = [...scene.querySelectorAll("h2, h3")].find(isSeen);
    if (!words) return false;
    return [...scene.querySelectorAll("img, canvas, svg, video")].filter(isSeen).some((picture) => {
      const [text, image] = [boxOf(words), boxOf(picture)];
      const isBeside = text.right <= image.left + 40 || image.right <= text.left + 40;
      const isLevel = text.top < image.bottom && image.top < text.bottom;
      return image.width > innerWidth * 0.3 && image.height > innerHeight * 0.3 && isBeside && isLevel;
    });
  };
  const opens = () => {
    if (!heading || boxOf(heading).top > innerHeight * 0.6) return false;
    const [title, start] = [boxOf(heading), document.dir === "rtl" ? "right" : "left"];
    return buttons.some((button) => {
      const { top, [start]: edge } = boxOf(button);
      return top > title.bottom && top < innerHeight && Math.abs(edge - title[start]) < 40;
    });
  };
  const closes = () => {
    const last = scenes.at(-1);
    return last !== undefined && last !== scenes[0] && buttons.some((button) => last.contains(button));
  };
  const page = lightOf(document.body) ?? 1;
  const habits = {
    "a bar at the top that ends in a button":
      isRow && [...header.querySelectorAll("a, button")].some(isButton),
    "a bar at the top that stays": isRow && /sticky|fixed/.test(getComputedStyle(header).position),
    "heading, paragraph and button in a column": opens(),
    "a slider": main.querySelector('input[type="range"]') !== null,
    "questions that unfold": main.querySelectorAll("details").length >= LARGE_LIST,
    "text beside a picture, scene after scene": scenes.filter(isHalved).length >= 2,
    "one scene below another, to the edges": scenes.length >= SCENES,
    "a last scene that repeats the action": closes(),
    "a dark foot under a light page": footer && page > 0.6 && (lightOf(footer) ?? 1) < 0.3,
  };
  return Object.keys(habits).filter((name) => habits[name]);
}

/** Each habit is fine; all of them together are the page that everybody has. */
export async function mouldProblems(address, page) {
  const habits = await page.evaluate(habitsInPage);
  if (habits.length < TOO_MANY) return [];
  const detail = `has ${habits.length} of the 9 habits of a page made by default: ${habits.join("; ")}`;
  return [{ rule: "usual-page", level: "warning", page: address, detail }];
}

export { habitsInPage };
