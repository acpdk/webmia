import assert from "node:assert/strict";
import { test } from "node:test";
import { drawHands, drawReport, STRUCTURES } from "../src/draw.js";

test("three hands share nothing, whatever comes out", () => {
  const always = [(below) => 0 * below, (below) => below - 1, (below) => Math.floor(below / 2), undefined];
  for (const below of always) {
    const hands = drawHands(below);
    assert.equal(hands.length, 3);
    for (const axis of Object.keys(hands[0])) {
      const values = hands.map((hand) => hand[axis]);
      assert.equal(new Set(values).size, 3, `${axis}: ${values}`);
      assert.ok(values.every((value) => typeof value === "string"));
    }
  }
});

test("every structure can come out, and says what it is", () => {
  const seen = new Set();
  for (let first = 0; first < Object.keys(STRUCTURES).length; first += 1) {
    seen.add(drawHands((below) => Math.min(first, below - 1))[0].structure);
  }
  assert.deepEqual([...seen].toSorted(), Object.keys(STRUCTURES).toSorted());
  const { summary, data, next } = drawReport();
  assert.equal(data.hands.length, 3);
  assert.equal(next.length, 3);
  for (const { structure, is } of data.hands) {
    assert.equal(is, STRUCTURES[structure].is);
    assert.ok(summary.includes(structure));
  }
});
