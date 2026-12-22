import { glide } from "./glide.ts";

/**
 * Tells a scene where the pointer is, for light that moves, depth or letters that react. The styles
 * read `--x` and `--y`, from -1 to 1, with 0 in the centre: what a phone and a keyboard get, so
 * nothing that people need may depend on them.
 */
export function followPointer(scene: HTMLElement) {
  const axis = (name: string) => glide(0, (value) => scene.style.setProperty(name, value.toFixed(4)));
  const [moveX, moveY] = [axis("--x"), axis("--y")];
  scene.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") {
      return;
    }
    const { left, top, width, height } = scene.getBoundingClientRect();
    moveX(((event.clientX - left) / width) * 2 - 1);
    moveY(((event.clientY - top) / height) * 2 - 1);
  });
  scene.addEventListener("pointerleave", () => {
    moveX(0);
    moveY(0);
  });
}

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  for (const scene of document.querySelectorAll<HTMLElement>("[data-pointer]")) {
    followPointer(scene);
  }
}
