/** Attack: tests/fuzz/cli.test.js */
export const EXIT = Object.freeze({ ok: 0, failed: 1, badInput: 2, missingTool: 3 });

/** An expected failure: the CLI prints it as an envelope and exits with `exit`. */
export class WebmiaError extends Error {
  constructor(message, { exit = EXIT.failed, data = {}, next = [], cause } = {}) {
    super(message, { cause });
    this.name = "WebmiaError";
    this.exit = exit;
    this.data = data;
    this.next = next;
  }
}

export const badInput = (message, details = {}) =>
  new WebmiaError(message, { ...details, exit: EXIT.badInput });

export const missingTool = (message, next) => new WebmiaError(message, { exit: EXIT.missingTool, next });

export function success({ summary, data = {}, warnings = [], next = [] }) {
  return { ok: true, summary, data, warnings, next };
}

export function failure(error) {
  return { ok: false, summary: error.message, data: error.data, warnings: [], next: error.next };
}
