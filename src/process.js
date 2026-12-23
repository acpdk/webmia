/** Attack: tests/limits.test.js */
import { spawn } from "node:child_process";
import { missingTool, WebmiaError } from "./envelope.js";

const MAX_OUTPUT = 1_000_000;
const TAIL = 4_000;

const keepTail = (text, chunk) => (text + chunk).slice(-MAX_OUTPUT);

function stopGroup(pid) {
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    // Discarded: it ended by itself just before.
  }
}

const SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"];

/**
 * Makes cancelling WebmIA also stop the program, which is in another process group.
 * Returns how to stop listening.
 */
function stopWithUs(child) {
  const stop = (signal) => {
    release();
    stopGroup(child.pid);
    process.kill(process.pid, signal);
  };
  const release = () => {
    for (const signal of SIGNALS) process.off(signal, stop);
  };
  for (const signal of SIGNALS) process.on(signal, stop);
  return release;
}

const PASSWORDS = ["WEBMIA_SFTP_PASSWORD", "WEBMIA_SFTP_KEY", "WEBMIA_SFTP_KEY_PASSPHRASE"];
export const CLOUDFLARE_ACCESS = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_API_KEY", "CF_API_TOKEN", "CF_API_KEY"];

/** No program needs WebmIA's own passwords, and any package of a site could read them. */
const environment = (env, without) =>
  Object.fromEntries(
    Object.entries({ ...process.env, ...env }).filter(([name]) => ![...PASSWORDS, ...without].includes(name)),
  );

/** Runs a program without a shell. Rejects when it is missing, times out or exits with an error. */
export function run(command, args, { cwd, env = {}, without = [], timeout = 10 * 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: environment(env, without),
      stdio: ["ignore", "pipe", "pipe"],
      /** Its own process group, so that a timeout also stops what the program started. */
      detached: true,
    });
    /** spawn's own timeout keeps Node.js alive until it ends when the program does not exist. */
    const timer = setTimeout(() => stopGroup(child.pid), timeout);
    const release = stopWithUs(child);
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      stdout = keepTail(stdout, chunk);
    });
    child.stderr.setEncoding("utf8").on("data", (chunk) => {
      stderr = keepTail(stderr, chunk);
    });
    child.on("error", (cause) => {
      clearTimeout(timer);
      release();
      reject(
        cause.code === "ENOENT"
          ? missingTool(`${command} is not installed`, [`Install ${command} and run the command again.`])
          : new WebmiaError(`${command} could not start: ${cause.message}`, { cause }),
      );
    });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      release();
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }
      const reason = signal
        ? `was stopped (${signal}), after up to ${timeout / 1000} s`
        : `exited with ${code}`;
      reject(
        new WebmiaError(`${command} ${args[0] ?? ""} ${reason}`, {
          data: { stdout: stdout.slice(-TAIL), stderr: stderr.slice(-TAIL) },
        }),
      );
    });
  });
}
