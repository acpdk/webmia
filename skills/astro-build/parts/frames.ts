import { glide } from "./glide.ts";

const still = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Plays a rendered sequence with the scroll, or with a slider: an object that opens, turns or comes apart.
 *
 *     <section data-frames={JSON.stringify(urls)}>
 *       <div class="pinned"><img src={first} alt="…"><canvas aria-hidden="true"></canvas></div>
 *     </section>
 *
 * The section is taller than the screen and `.pinned` is sticky. With an `<input type="range">` inside, the
 * slider plays it instead, also for people who asked for less motion, and the section needs no extra
 * height. The picture stays for those who do not
 * get the sequence: without scripts, with less motion or while the frames arrive. If the end is what
 * explains the object, show it to those who asked for less motion:
 *
 *     <picture><source srcset={last} media="(prefers-reduced-motion: reduce)"><img …></picture>
 *
 * With `data-blend`, each picture melts into the next one. It is for a few pictures of the same view, such as
 * the hours of a day; something that turns or opens would leave a ghost. `data-frame` on the section says which
 * one is shown, for the styles or a script that change the words with it.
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
    const position = progress * (urls.length - 1);
    const wanted = Math.round(position);
    // Until all have arrived, the nearest earlier one stands in.
    const frame = frames.slice(0, wanted + 1).findLast(Boolean);
    if (frame) {
      canvas.width = frame.width;
      canvas.height = frame.height;
      context.drawImage(frame, 0, 0);
      section.dataset.frame = String(frames.indexOf(frame));
      const before = Math.floor(position);
      const [under, over] = [frames[before], frames[before + 1]];
      if (section.dataset.blend !== undefined && under && over) {
        context.drawImage(under, 0, 0);
        context.globalAlpha = position - before;
        context.drawImage(over, 0, 0);
      }
    }
  };
  const slider = section.querySelector<HTMLInputElement>('input[type="range"]');
  if (!slider && still.matches) {
    return;
  }
  const progress = () => {
    if (slider) {
      const [low, high] = [Number(slider.min || 0), Number(slider.max || 100)];
      return (slider.valueAsNumber - low) / (high - low);
    }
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
        const source: EventTarget = slider ?? window;
        source.addEventListener(slider ? "input" : "scroll", () => move(progress()), { passive: true });
        // Coming back to the page, the browser puts the slider where it was, without an event.
        addEventListener("pageshow", () => move(progress()));
        move(progress());
        // One that fails leaves a gap that the earlier frame fills.
        Promise.allSettled(urls.map(load));
      }
    },
    { rootMargin: "100%" },
  );
  watcher.observe(section);
}

for (const section of document.querySelectorAll<HTMLElement>("[data-frames]")) {
  playFrames(section);
}
