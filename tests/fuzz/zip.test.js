import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32, inflateRawSync } from "node:zlib";
import fc from "fast-check";
import { zip } from "../../src/pack/zip.js";
import { attack } from "../support/fuzz.js";

const CENTRAL_SIZE = 46;
const END_SIZE = 22;

/** The files a program would unpack, read from the index at the end as the format says. */
function unpacked(archive) {
  const end = archive.length - END_SIZE;
  assert.equal(archive.toString("latin1", end, end + 4), "PK\x05\x06");
  const files = [];
  let at = archive.readUInt32LE(end + 16);
  for (let left = archive.readUInt16LE(end + 10); left > 0; left -= 1) {
    const [checksum, packed, size] = [16, 20, 24].map((field) => archive.readUInt32LE(at + field));
    const nameEnd = at + CENTRAL_SIZE + archive.readUInt16LE(at + 28);
    const local = archive.readUInt32LE(at + 42);
    const body = local + 30 + archive.readUInt16LE(local + 26);
    const content = inflateRawSync(archive.subarray(body, body + packed));
    assert.equal(content.length, size);
    assert.equal(crc32(content), checksum);
    files.push({ path: archive.toString("utf8", at + CENTRAL_SIZE, nameEnd), content });
    at = nameEnd;
  }
  assert.equal(at, end);
  return files;
}

const file = fc
  .tuple(fc.string({ unit: "grapheme", minLength: 1 }), fc.uint8Array({ maxLength: 500 }))
  .map(([path, bytes]) => ({ path, content: Buffer.from(bytes) }));

test("a .zip gives back every file as it was", () =>
  attack(
    fc.tuple(
      fc.array(file, { maxLength: 8 }),
      fc.date({ min: new Date(1981, 0), max: new Date(2107, 0), noInvalidDate: true }),
    ),
    ([files, date]) => assert.deepEqual(unpacked(zip(files, date)), files),
  ));
