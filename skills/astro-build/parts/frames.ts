import { glide } from "./glide.ts";

/**
 * Plays a rendered sequence with the scroll: an object that opens, turns or comes apart.
 *
 *     <section data-frames={JSON.stringify(urls)}>
 *       <div class="pinned"><img src={first} alt="…"><canvas aria-hidden="true"></canvas></div>
 *     </section>
 *
 * The section is taller than the screen and `.pinned` is sticky. The picture stays for those who do not
 * get the sequence: without scripts, with less motion or while the frames arrive. If the end is what
 * explains the object, show it to those who asked for less motion:
 *
 *     <picture><source srcset={last} media="(prefers-reduced-motion: reduce)"><img …></picture>
 */
export function playFrames(section: HTMLElement) {
  const canvas = section.querySelector("canvas");
  const context = canvas?.getContext("2d");
  const urls: string[] = JSON.parse(section.dataset.frames ?? "[]");
  if (!canvas || !context || urls.length === 0) {
    return;
  }
  const frames: ImageBitmap[] = [];
  let shown = 0;
  const draw = (progress: number) => {
    shown = progress;
    const wanted = Math.round(progress * (urls.length - 1));
    // Until all have arrived, the nearest earlier one stands in.
    const frame = frames.slice(0, wanted + 1).findLast(Boolean);
    if (frame) {
      canvas.width = frame.width;
      canvas.height = frame.height;
      context.drawImage(frame, 0, 0);
      section.dataset.frame = String(frames.indexOf(frame));
    }
  };
  const progress = () => {
    const { top, height } = section.getBoundingClientRect();
    return Math.min(1, Math.max(0, -top / Math.max(1, height - innerHeight)));
  };
  const move = glide(progress(), draw);
  const load = async (url: string, index: number) => {
    const response = await fetch(url);
    frames[index] = await createImageBitmap(await response.blob());
    draw(shown);
  };
  const watcher = new IntersectionObserver(
    (entries) => {
      if (entries.at(-1)?.isIntersecting) {
        watcher.disconnect();
        addEventListener("scroll", () => move(progress()), { passive: true });
        move(progress());
        // One that fails leaves a gap that the earlier frame fills.
        Promise.allSettled(urls.map(load));
      }
    },
    { rootMargin: "100%" },
  );
  watcher.observe(section);
}

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  for (const section of document.querySelectorAll<HTMLElement>("[data-frames]")) {
    playFrames(section);
  }
}
