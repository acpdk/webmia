import { glide } from "./glide.ts";

/**
 * Lets a native range move something: a comparison, a dial, an object that turns, a day that passes.
 * The keyboard, touch and screen readers work because the control is a real one.
 *
 *     <figure data-range>
 *       <input type="range" min="0" max="100" value="50" aria-label="Compare before and after">
 *     </figure>
 *
 * The styles read `--value`, from 0 to 1.
 */
export function followRange(host: HTMLElement) {
  const input = host.querySelector<HTMLInputElement>('input[type="range"]');
  if (!input) {
    return;
  }
  const share = () => {
    const [low, high] = [Number(input.min || 0), Number(input.max || 100)];
    return (input.valueAsNumber - low) / (high - low);
  };
  const move = glide(share(), (value) => host.style.setProperty("--value", value.toFixed(4)));
  input.addEventListener("input", () => move(share()));
  // Coming back to the page, the browser puts the slider where it was, without an event.
  addEventListener("pageshow", () => move(share()));
}

for (const host of document.querySelectorAll<HTMLElement>("[data-range]")) {
  followRange(host);
}
