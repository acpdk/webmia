import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import fc from "fast-check";
import { main } from "../../src/cli.js";
import { EXIT } from "../../src/envelope.js";
import { attack, hostileText } from "../support/fuzz.js";

const WORDS =
  "draw init validate legal build verify pack deploy check preview publish rollback help all constructor __proto__ " +
  "--answers --preview --browser --page --yes --adopt --url --to --no-yes -- - -h --version --yes=1";

let folder;
const start = process.cwd();
before(async () => {
  folder = await mkdtemp(join(tmpdir(), "webmia-fuzz-"));
  process.chdir(folder);
});
after(async () => {
  process.chdir(start);
  await rm(folder, { recursive: true });
});

test("any arguments get one answer in JSON and a documented exit code, and write nothing", () =>
  attack(
    fc.array(fc.oneof({ weight: 4, arbitrary: fc.constantFrom(...WORDS.split(" ")) }, hostileText), {
      maxLength: 6,
    }),
    async (argv) => {
      let printed = "";
      const exit = await main(argv, { write: (text) => (printed += text) });
      const answer = JSON.parse(printed);
      assert.ok(Object.values(EXIT).includes(exit));
      assert.equal(answer.ok, exit === EXIT.ok);
      assert.ok(!printed.includes("Unexpected:"), printed);
      assert.deepEqual(await readdir(folder), []);
    },
  ));
