const SHARPEST = 2;

export interface Scene {
  /** Draws one frame. `seconds` only counts while the scene is on the screen. */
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
 * first frame is drawn: the styles then hide the picture. If anything fails, the picture stays.
 */
export function openStage(
  stage: HTMLElement,
  load: () => Promise<{ create(canvas: HTMLCanvasElement): Scene }>,
) {
  const canvas = stage.querySelector("canvas");
  if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  let scene: Scene | undefined;
  let isLoading = false;
  let isRunning = false;
  let isSeen = false;
  let seconds = 0;
  let before = 0;

  const frame = (now: number) => {
    if (!scene || !isSeen) {
      isRunning = false;
      before = 0;
      return;
    }
    seconds += before ? (now - before) / 1000 : 0;
    before = now;
    scene.draw(seconds);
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
      scene = create(canvas);
      new ResizeObserver(fit).observe(stage);
      fit();
      play();
    } catch {
      // A device without WebGL, or a file that did not arrive: the picture is already there.
      scene = undefined;
    }
  };
  canvas.addEventListener("webglcontextlost", () => {
    scene = undefined;
    delete stage.dataset.live;
  });
  new IntersectionObserver(
    ([entry]) => {
      isSeen = entry?.isIntersecting ?? false;
      if (isSeen && !isLoading) {
        start();
      }
      play();
    },
    { rootMargin: "50%" },
  ).observe(stage);
}
