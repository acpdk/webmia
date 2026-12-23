import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { publishedVersions, versionBefore } from "../../src/deploy/cloudflare.js";
import { WebmiaError } from "../../src/envelope.js";
import { attack, hostileText } from "../support/fuzz.js";

const loose = fc.oneof(hostileText, fc.jsonValue());
const deployment = fc.record(
  {
    created_on: loose,
    versions: fc.oneof(
      fc.array(
        fc.record({ version_id: fc.oneof(fc.uuid(), loose), percentage: fc.oneof(fc.nat(100), loose) }),
      ),
      loose,
    ),
  },
  { requiredKeys: [] },
);

test("whatever Wrangler answers gives versions to go back to, or an error that says so", () =>
  attack(
    fc.oneof(hostileText, fc.oneof(fc.array(deployment), fc.jsonValue()).map(JSON.stringify)),
    (answer) => {
      let history;
      try {
        history = publishedVersions(answer);
      } catch (cause) {
        assert.ok(cause instanceof WebmiaError, `${cause?.stack}`);
        return;
      }
      assert.ok(history.every(({ version }) => /^[0-9a-f-]{36}$/.test(version)));
      versionBefore(history);
    },
  ));

test("going back never stays where it was, and each time it goes further back", () =>
  attack(fc.array(fc.constantFrom(..."abcde").map((version) => ({ version }))), (published) => {
    const history = [...published];
    const visited = [];
    for (let target = versionBefore(history); target; target = versionBefore(history)) {
      assert.notEqual(target, history.at(-1).version);
      assert.ok(!visited.includes(target));
      visited.push(target);
      history.push({ version: target });
    }
  }));
