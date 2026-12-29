/* oxlint-disable eslint/one-var, typescript/prefer-readonly-parameter-types, vitest/no-hooks, vitest/require-top-level-describe -- Shared Vitest setup registers global stderr guards for every test file. */
// Vitest reports `console.error` and `console.warn` as stderr. Capture them so
// Tests fail instead of letting warnings pass unnoticed.
import { afterAll, afterEach } from "vitest";
import { format } from "node:util";

/** @type {string[]} */
const stderrMessages = [];

/**
@param {readonly unknown[]} arguments_
@returns {void}
*/
const recordStderr = function recordStderr(arguments_) {
  stderrMessages.push(format(...arguments_));
};

const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

/**
@param {string} phase
@returns {void}
*/
const assertNoStderr = function assertNoStderr(phase) {
  if (stderrMessages.length === 0) {
    return;
  }
  const messages = stderrMessages.splice(0);
  throw new Error(
    `Unexpected stderr output ${phase}:\n\n${messages.join("\n\n")}`,
  );
};

/**
@param {...unknown} arguments_
@returns {void}
*/
const reportConsoleError = function reportConsoleError(...arguments_) {
  recordStderr(arguments_);
  Reflect.apply(originalConsoleError, console, arguments_);
};

/**
@param {...unknown} arguments_
@returns {void}
*/
const reportConsoleWarn = function reportConsoleWarn(...arguments_) {
  recordStderr(arguments_);
  Reflect.apply(originalConsoleWarn, console, arguments_);
};

console.error = reportConsoleError;
console.warn = reportConsoleWarn;

afterEach(() => {
  assertNoStderr("during test");
});

afterAll(() => {
  assertNoStderr("after the test file");
});
