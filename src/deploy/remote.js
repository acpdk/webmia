/** Attack: tests/sftp.test.js */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { posix } from "node:path";
import Client from "ssh2-sftp-client";
import { within } from "../deadline.js";
import { sha256 } from "../dist.js";
import { badInput, WebmiaError } from "../envelope.js";

const READY_TIMEOUT = 20_000;
const CONNECT_TIMEOUT = 2 * READY_TIMEOUT;
const OPERATION_TIMEOUT = 120_000;
const CLOSE_TIMEOUT = 5_000;
/** Slower than this, a transfer counts as stopped. */
const MIN_BYTES_PER_MS = 10;
const SILENT = "the server stopped answering";
/** The library prints dropped connections on standard output, where only the answer may go. */
const QUIET = { error: () => undefined, end: () => undefined, close: () => undefined };
const NO_SUCH_FILE = 2;
const NEW = ".webmia-new";
const OLD = ".webmia-old";

const fingerprint = (key) => `SHA256:${createHash("sha256").update(key).digest("base64").replace(/=+$/, "")}`;

/** Reads the credentials from the environment only: they never go in site.yaml or in arguments. */
async function credentials(env = process.env) {
  if (env.WEBMIA_SFTP_KEY) {
    const privateKey = await readFile(env.WEBMIA_SFTP_KEY).catch((cause) => {
      throw badInput("The file named in WEBMIA_SFTP_KEY cannot be read", { cause });
    });
    return { privateKey, passphrase: env.WEBMIA_SFTP_KEY_PASSPHRASE };
  }
  if (env.WEBMIA_SFTP_PASSWORD) {
    return { password: env.WEBMIA_SFTP_PASSWORD };
  }
  if (env.SSH_AUTH_SOCK) {
    return { agent: env.SSH_AUTH_SOCK };
  }
  throw badInput("There are no SFTP credentials", {
    next: ["Set WEBMIA_SFTP_PASSWORD, or WEBMIA_SFTP_KEY with the path of a private key."],
  });
}

function hostKeyError(expected, seen) {
  const next = [
    `Compare ${seen} with the fingerprint your hosting provider publishes.`,
    "If they match, write it in deploy.sftp.host_key in site.yaml.",
  ];
  return expected
    ? new WebmiaError("The server's key is not the one in site.yaml; nothing was sent", {
        data: { seen },
        next,
      })
    : badInput("deploy.sftp.host_key is missing; nothing was sent", { data: { seen }, next });
}

/** The files of a server. Every operation has a deadline, so a silent server cannot hang the command. */
class Remote {
  #client;
  #timeout;

  constructor(client, timeout) {
    this.#client = client;
    this.#timeout = timeout;
  }

  #do(operation, ...args) {
    return within(this.#timeout, this.#client[operation](...args), SILENT);
  }

  /**
   * Attributes of a path, without following links; undefined when it does not exist. The library
   * reports any failure as "does not exist", which would let a foreign file be overwritten.
   */
  lstat(path) {
    const answer = new Promise((resolve, reject) => {
      this.#client.sftp.lstat(path, (cause, attributes) => {
        if (cause && cause.code !== NO_SUCH_FILE) reject(cause);
        else resolve(cause ? undefined : attributes);
      });
    });
    return within(this.#timeout, answer, SILENT);
  }

  async isFolder(path) {
    // Discarded: whatever cannot be looked up is not a folder to publish in.
    return (await this.#do("stat", path).catch(() => undefined))?.isDirectory === true;
  }

  #transfer(size, promise) {
    return within(this.#timeout + size / MIN_BYTES_PER_MS, promise, SILENT);
  }

  /** The content of a file. The library answers an empty one with an empty array instead of a buffer. */
  async read(path) {
    const size = (await this.lstat(path))?.size ?? 0;
    const content = await this.#transfer(size, this.#client.get(path));
    return Buffer.isBuffer(content) ? content : Buffer.alloc(0);
  }

  async hash(path) {
    return sha256(await this.read(path));
  }

  async folders(path) {
    const entries = (await this.lstat(path)) ? await this.#do("list", path) : [];
    return entries.filter((entry) => entry.type === "d").map((entry) => entry.name);
  }

  removeFolder(path) {
    return this.#do("rmdir", path, true);
  }

  /**
   * Writes a file under a temporary name and swaps it in, so visitors never get half of it. That name is
   * removed first and created anew, so a link left there is never followed.
   */
  async write(path, content) {
    await this.#do("mkdir", posix.dirname(path), true);
    await this.#do("delete", path + NEW, true);
    const options = { writeStreamOptions: { flags: "wx" } };
    await this.#transfer(content.length, this.#client.put(content, path + NEW, options));
    try {
      await this.#do("posixRename", path + NEW, path);
    } catch {
      // Discarded: the server may lack the extension, and a real failure stops the swap too.
      await this.#swap(path);
    }
  }

  /**
   * Servers without the OpenSSH extension cannot rename over a file. The old one stays until the
   * new one is in place, so a cut never loses both.
   */
  async #swap(path) {
    if (await this.lstat(path)) {
      await this.#do("delete", path + OLD, true);
      await this.#do("rename", path, path + OLD);
    }
    await this.#do("rename", path + NEW, path);
    // Discarded: the change is done, and a leftover copy is no reason to call it a failure.
    await this.#do("delete", path + OLD, true).catch(() => undefined);
  }

  /** Deletes a file and whatever an interrupted write left next to it. */
  async remove(path) {
    for (const target of [path + NEW, path + OLD, path]) {
      if (await this.lstat(target)) {
        await this.#do("delete", target);
      }
    }
  }

  /** Where to read a file that `write` writes: its old copy if a cut left only that. */
  async survivor(path) {
    return !(await this.lstat(path)) && (await this.lstat(path + OLD)) ? path + OLD : path;
  }

  async close() {
    // Discarded: the work has ended, and the connection is destroyed next.
    await within(CLOSE_TIMEOUT, this.#client.end(), SILENT).catch(() => undefined);
    this.#client.client?.destroy();
  }
}

/**
 * Opens a connection, hands it to `use` and always closes it. Each request waits for its answer, so
 * packets are sent without delay: TCP would hold the small ones back about 40 ms.
 */
export async function withRemote(
  settings,
  use,
  { timeout = OPERATION_TIMEOUT, connectTimeout = CONNECT_TIMEOUT } = {},
) {
  const client = new Client("webmia", QUIET);
  const remote = new Remote(client, timeout);
  const login = await credentials();
  let seen;
  try {
    const connected = client.connect({
      host: settings.host,
      port: settings.port,
      username: settings.user,
      readyTimeout: READY_TIMEOUT,
      ...login,
      hostVerifier: (key) => {
        seen = fingerprint(key);
        return seen === settings.host_key;
      },
    });
    client.client.setNoDelay(true);
    await within(connectTimeout, connected, SILENT);
  } catch (cause) {
    await remote.close();
    if (seen && seen !== settings.host_key) {
      throw hostKeyError(settings.host_key, seen);
    }
    throw new WebmiaError(`Could not connect to ${settings.host}: ${cause.message}`, { cause });
  }
  try {
    return await use(remote);
  } catch (cause) {
    if (cause instanceof WebmiaError) throw cause;
    throw new WebmiaError(`SFTP failed: ${cause.message}`, {
      cause,
      next: ["Run the same command without --yes: it shows the state of the server and changes nothing."],
    });
  } finally {
    await remote.close();
  }
}
