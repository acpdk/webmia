const STIFFNESS = 0.012;
const SETTLED = 0.0005;
const LONGEST_FRAME = 50;

const still = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Follows a target value smoothly and calls `apply` on each frame until it arrives. Between movements
 * nothing runs. For people who asked for less motion, it goes straight to the target.
 */
export function glide(start: number, apply: (value: number) => void) {
  let value = start;
  let target = start;
  let before = 0;
  const step = (now: number) => {
    // A frame can be dated before the event that asked for it.
    const elapsed = Math.min(LONGEST_FRAME, Math.max(0, now - before));
    before = now;
    value += (target - value) * (1 - Math.exp(-STIFFNESS * elapsed));
    if (still.matches || Math.abs(target - value) < SETTLED) {
      value = target;
      before = 0;
    } else {
      requestAnimationFrame(step);
    }
    apply(value);
  };
  apply(value);
  return (next: number) => {
    target = next;
    if (before === 0 && value !== target) {
      before = performance.now();
      requestAnimationFrame(step);
    }
  };
}
