import fc from "fast-check";

const RUNS = Number(process.env.WEBMIA_FUZZ_RUNS ?? 200);
const SEED = process.env.WEBMIA_FUZZ_SEED;
/** One case that takes longer is a hang: every input here is small. */
const SLOWEST_MS = 2_000;

/**
 * Tries `check` with random values: a few on every change, many at night. A failure prints its seed and the
 * smallest case that still fails; WEBMIA_FUZZ_SEED repeats it.
 * A test that costs more per case asks for a `share` of them.
 */
export function attack(arbitrary, check, { share = 1 } = {}) {
  const timed = async (value) => {
    const start = performance.now();
    await check(value);
    const took = performance.now() - start;
    if (took > SLOWEST_MS) throw new Error(`One case took ${Math.round(took)} ms`);
  };
  return fc.assert(fc.asyncProperty(arbitrary, timed), {
    numRuns: Math.max(1, Math.round(RUNS * share)),
    seed: SEED === undefined ? undefined : Number(SEED),
  });
}

/** Text with the characters that parsers tend to get wrong. */
export const hostileText = fc.oneof(
  fc.string({ unit: "binary" }),
  fc
    .array(
      fc.constantFrom(
        ..."/\\.:;,-_%#?&='\"`<>{}[]()|!*@~ \n\r\t\0\u007f\u00a0\u200b\u202e٣é",
        "..",
        "//",
        "a",
        "0",
      ),
    )
    .map((parts) => parts.join("")),
);
