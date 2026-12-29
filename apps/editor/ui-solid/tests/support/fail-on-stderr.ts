/* oxlint-disable unicorn-js/no-top-level-side-effects -- Setup module installs console wrappers on import. */
// Vitest reports `console.error` and `console.warn` as stderr. Capture them so
// Tests fail instead of letting warnings pass unnoticed.
import { format } from "node:util";

const stderrMessages: string[] = [],
  recordStderr = function recordStderr(arguments_: readonly unknown[]): void {
    stderrMessages.push(format(...arguments_));
  },
  originalConsoleError = console.error.bind(console),
  originalConsoleWarn = console.warn.bind(console),
  failOnStderr = {
    assertNone: function assertNone(phase: string): void {
      if (stderrMessages.length === 0) {
        return;
      }
      const messages = stderrMessages.splice(0);
      throw new Error(
        `Unexpected stderr output ${phase}:\n\n${messages.join("\n\n")}`,
      );
    },
  };

console.error = (...arguments_: readonly unknown[]): void => {
  recordStderr(arguments_);
  originalConsoleError(...arguments_);
};

console.warn = (...arguments_: readonly unknown[]): void => {
  recordStderr(arguments_);
  originalConsoleWarn(...arguments_);
};

export default failOnStderr;
