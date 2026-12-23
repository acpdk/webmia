const SHARPEST = 2;
const LONGEST_FRAME = 0.1;

export interface Scene {
  /**
   * Draws one frame. `seconds` only counts while the scene is on the screen, and stays at 0 for
   * people who asked for less motion: what moves by itself must depend on it, and look right at 0.
   */
  draw(seconds: number): void;
  resize(width: number, height: number, ratio: number): void;
}

/**
 * Holds a scene drawn in real time, such as one of Three.js, without making the page wait for it.
 *
 *     <div class="stage"><img src={poster} alt="…"><canvas aria-hidden="true"></canvas></div>
 *
 *     openStage(stage, () => import("./shoe-scene"));
 *
 * The scene is downloaded when it comes near, rests while nobody sees it, and gets `data-live` once its
 * first frame is drawn: the styles then hide the picture. If anything fails, the picture stays or comes
 * back. `create` may be async, to wait for a model before the picture goes.
 */
export function openStage(
  stage: HTMLElement,
  load: () => Promise<{ create(canvas: HTMLCanvasElement): Scene | Promise<Scene> }>,
) {
  const canvas = stage.querySelector("canvas");
  if (!canvas) {
    return;
  }
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let scene: Scene | undefined;
  let isLoading = false;
  let isRunning = false;
  let isSeen = false;
  let seconds = 0;
  let before = 0;

  const stop = (cause: unknown) => {
    scene = undefined;
    delete stage.dataset.live;
    reportError(cause);
  };
  const frame = (now: number) => {
    if (!scene || !isSeen) {
      isRunning = false;
      before = 0;
      return;
    }
    if (before && !still.matches) {
      seconds += Math.min(LONGEST_FRAME, Math.max(0, now - before) / 1000);
    }
    before = now;
    try {
      scene.draw(seconds);
    } catch (cause) {
      stop(cause);
      return;
    }
    stage.dataset.live = "";
    requestAnimationFrame(frame);
  };
  const play = () => {
    if (scene && isSeen && !isRunning) {
      isRunning = true;
      requestAnimationFrame(frame);
    }
  };
  const fit = () =>
    scene?.resize(stage.clientWidth, stage.clientHeight, Math.min(SHARPEST, devicePixelRatio));
  const start = async () => {
    isLoading = true;
    try {
      const { create } = await load();
      scene = await create(canvas);
      new ResizeObserver(fit).observe(stage);
      fit();
      play();
    } catch (cause) {
      // Such as a device without WebGL, or a file that did not arrive.
      stop(cause);
    }
  };
  canvas.addEventListener("webglcontextlost", () => stop("The scene lost the graphics card"));
  new IntersectionObserver(
    (entries) => {
      isSeen = entries.at(-1)?.isIntersecting ?? false;
      if (isSeen && !isLoading) {
        start();
      }
      play();
    },
    { rootMargin: "50%" },
  ).observe(stage);
}
