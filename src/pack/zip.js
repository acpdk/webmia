/** Attack: tests/fuzz/zip.test.js */
import { crc32, deflateRawSync } from "node:zlib";
import { WebmiaError } from "../envelope.js";

const UTF8_NAMES = 0x0800;
const DEFLATE = 8;
const MAX_BYTES = 0xffffffff;
/** The next number says that the count is in another part of the file. */
const MAX_FILES = 0xfffe;

function record(signature, fields) {
  const parts = [Buffer.from(signature)];
  for (const [size, value] of fields) {
    const part = Buffer.alloc(size);
    part.writeUIntLE(value, 0, size);
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** The date as the format keeps it: two numbers, with seconds in pairs. */
function dosDate(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

const tooLarge = () => new WebmiaError("The site is too large for a .zip file");

/** Makes a .zip from `files`, a list of `{ path, content }` with paths separated by "/". */
export function zip(files, date) {
  if (files.length > MAX_FILES) throw tooLarge();
  const { time, day } = dosDate(date);
  const bodies = [];
  const index = [];
  let offset = 0;
  for (const { path, content } of files) {
    const name = Buffer.from(path, "utf8");
    const data = deflateRawSync(content);
    const shared = [
      [2, 20],
      [2, UTF8_NAMES],
      [2, DEFLATE],
      [2, time],
      [2, day],
      [4, crc32(content)],
      [4, data.length],
      [4, content.length],
      [2, name.length],
      [2, 0],
    ];
    const body = Buffer.concat([record("PK\x03\x04", shared), name, data]);
    index.push(record("PK\x01\x02", [[2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), name);
    bodies.push(body);
    offset += body.length;
  }
  const directory = Buffer.concat(index);
  // Stryker disable next-line all: a test would need 4 GB, see D30 in docs/debt.md
  if (offset + directory.length > MAX_BYTES) throw tooLarge();
  const end = record("PK\x05\x06", [
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, directory.length],
    [4, offset],
    [2, 0],
  ]);
  return Buffer.concat([...bodies, directory, end]);
}
