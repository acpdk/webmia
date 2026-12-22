import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { SECURITY_HEADERS } from "../headers.js";
import { addressOf } from "./site-rules.js";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
};

/** Serves the listed files on this computer only, with the headers of the real site. */
export async function serve(dist, files) {
  const served = new Map(files.map((file) => [addressOf(file.path), join(dist, file.path)]));
  const server = createServer(async (request, response) => {
    const path = decodeURI(URL.parse(request.url, "http://localhost")?.pathname ?? "/");
    const file = served.get(path) ?? served.get("/404.html");
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      response.setHeader(name, value);
    }
    response.setHeader("Content-Type", TYPES[extname(file ?? "")] ?? "application/octet-stream");
    response.statusCode = served.has(path) ? 200 : 404;
    response.end(file ? await readFile(file) : "");
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => closeServer(server) };
}

const closeServer = (server) =>
  new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
