import { crc32, deflateRawSync } from "node:zlib";

const UTF8_NAMES = 0x0800;
const DEFLATE = 8;
// The first date the format can hold, so that the same site always gives the same file.
const DATE = 0x21;
const MAX_BYTES = 0xffffffff;
const MAX_FILES = 0xffff;

function record(signature, fields) {
  const parts = [Buffer.from(signature)];
  for (const [size, value] of fields) {
    const part = Buffer.alloc(size);
    part.writeUIntLE(value, 0, size);
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** Makes a .zip from `files`, a list of `{ path, content }` with paths separated by "/". */
export function zip(files) {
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
      [2, 0],
      [2, DATE],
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
  if (offset + directory.length > MAX_BYTES || files.length > MAX_FILES) {
    throw new Error("The site is too large for a .zip file");
  }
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
