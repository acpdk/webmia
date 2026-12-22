import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { posix } from "node:path";
import Client from "ssh2-sftp-client";
import { badInput, WebmiaError } from "../envelope.js";

const READY_TIMEOUT = 20_000;

const fingerprint = (key) => `SHA256:${createHash("sha256").update(key).digest("base64").replace(/=+$/, "")}`;

/** Reads the credentials from the environment only: they never go in site.yaml or in arguments. */
export async function credentials(env = process.env) {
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

/** Opens a connection, hands it to `use` and always closes it. */
export async function withConnection(settings, use) {
  const client = new Client();
  let seen;
  const login = await credentials();
  try {
    await client.connect({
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
  } catch (cause) {
    await client.end().catch(() => undefined);
    if (seen && seen !== settings.host_key) {
      throw hostKeyError(settings.host_key, seen);
    }
    throw new WebmiaError(`Could not connect to ${settings.host}: ${cause.message}`, { cause });
  }
  try {
    return await use(client);
  } catch (cause) {
    throw cause instanceof WebmiaError ? cause : new WebmiaError(`SFTP failed: ${cause.message}`, { cause });
  } finally {
    await client.end();
  }
}

/** Type and size of a remote path, without following links; undefined when it does not exist. */
export async function remoteEntry(client, path) {
  const type = await client.exists(path);
  if (!type) {
    return undefined;
  }
  return { type, size: type === "-" ? (await client.stat(path)).size : 0 };
}

const NEW = ".webmia-new";
const OLD = ".webmia-old";

/** Writes a file under a temporary name and swaps it in, so visitors never get half of it. */
export async function putFile(client, content, path) {
  await client.mkdir(posix.dirname(path), true);
  await client.put(content, path + NEW);
  try {
    await client.posixRename(path + NEW, path);
  } catch {
    await swapWithoutPosixRename(client, path);
  }
}

// Servers without the OpenSSH extension cannot rename over a file. The old one stays until the
// new one is in place, so a cut never loses both.
async function swapWithoutPosixRename(client, path) {
  if (await client.exists(path)) {
    await client.delete(path + OLD, true);
    await client.rename(path, path + OLD);
  }
  await client.rename(path + NEW, path);
  await client.delete(path + OLD, true);
}

/** Deletes a file and whatever an interrupted putFile left next to it. */
export async function removeFile(client, path) {
  for (const leftover of [path + NEW, path + OLD, path]) {
    await client.delete(leftover, true);
  }
}

/** Where to read a file that putFile writes: its old copy if a cut left only that. */
export async function survivingPath(client, path) {
  return !(await client.exists(path)) && (await client.exists(path + OLD)) ? path + OLD : path;
}
