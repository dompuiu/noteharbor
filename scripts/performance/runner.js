// Real-browser performance benchmark CLI entry point.
//
// Seeds deterministic SQLite fixtures, starts the Rust API and Vite dev server
// For each fixture size, drives Chromium through Playwright with CPU
// Throttling, compares results with the checked-in baseline, enforces budgets,
// And writes the JSON artifact under `target/performance/`.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable unicorn-js/prefer-error-is-error -- TypeScript ES2023 lib does not declare Error.isError. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- CLI orchestration lists build, fixture, report and budget steps. */
/* eslint-disable unicorn-js/prefer-dispose, unicorn-js/try-complexity -- Server and browser handles close in finally blocks. */
import nodePath from "node:path";
import { realpathSync } from "node:fs";

import entryPath from "../entry.js";
import processesModule from "./processes.js";
import runnerBenchmarkModule from "./runner-benchmark.js";
import runnerIoModule from "./runner-io.js";
import runnerOptionsModule from "./runner-options.js";

/** @typedef {import("./runner-types.js").RunnerOptions} RunnerOptions */

const { resolve } = nodePath,
  { stopAllProcesses } = processesModule,
  { runAllNotesBenchmark, runBenchmark } = runnerBenchmarkModule,
  { mergeBaselineFixtures } = runnerIoModule,
  { parseAllNotesArguments, parseArguments } = runnerOptionsModule,
  EXIT_FAILURE = 1,
  SIGHUP_EXIT = 129,
  SIGINT_EXIT = 130,
  SIGQUIT_EXIT = 131,
  SIGTERM_EXIT = 143;

/**
@param {number} code
@returns {Promise<void>}
*/
const handleSignal = async function handleSignal(code) {
  await stopAllProcesses();
  process.exitCode = code;
};

/** @returns {void} */
const installSignalCleanup = function installSignalCleanup() {
  process.once("SIGHUP", () => {
    void handleSignal(SIGHUP_EXIT);
  });
  process.once("SIGINT", () => {
    void handleSignal(SIGINT_EXIT);
  });
  process.once("SIGQUIT", () => {
    void handleSignal(SIGQUIT_EXIT);
  });
  process.once("SIGTERM", () => {
    void handleSignal(SIGTERM_EXIT);
  });
};

/**
@param {unknown} error
@returns {string}
*/
const errorDetail = function errorDetail(error) {
  if (error instanceof Error && error.stack !== undefined) {
    return error.stack;
  }
  return String(error);
};

/**
@param {RunnerOptions} options
@returns {Promise<number>}
*/
const runCliBenchmark = async function runCliBenchmark(options) {
  try {
    return await runBenchmark(options);
  } catch (error) {
    console.error(errorDetail(error));
    return EXIT_FAILURE;
  } finally {
    await stopAllProcesses();
  }
};

/**
@param {unknown} error
@returns {{ readonly code: number, readonly message: string }}
*/
const cliError = function cliError(error) {
  let code = EXIT_FAILURE,
    message = String(error);
  if (
    typeof error === "object" &&
    error !== null &&
    "exitCode" in error &&
    typeof error.exitCode === "number"
  ) {
    code = error.exitCode;
  }
  if (error instanceof Error) {
    const { message: errorMessage } = error;
    message = errorMessage;
  }
  return { code, message };
};

/**
@param {{ readonly options: RunnerOptions & { readonly root: string }, readonly runs: number }} parsed
@returns {Promise<number>}
*/
const runAllNotesCli = async function runAllNotesCli(parsed) {
  try {
    return await runAllNotesBenchmark(parsed);
  } catch (error) {
    console.error(errorDetail(error));
    return EXIT_FAILURE;
  } finally {
    await stopAllProcesses();
  }
};

/**
@param {readonly string[]} arguments_
@param {string} root
@returns {Promise<number>}
*/
const runParsedBenchmark = async function runParsedBenchmark(arguments_, root) {
  if (arguments_.includes("--all-notes")) {
    const filtered = arguments_.filter(
        (argument) => argument !== "--all-notes",
      ),
      parsed = parseAllNotesArguments(filtered, root);
    return runAllNotesCli(parsed);
  }
  const options = parseArguments(arguments_, root);
  return runCliBenchmark({ ...options, root });
};

/**
@param {readonly string[]} arguments_
@returns {Promise<number>}
*/
const main = async function main(arguments_) {
  const root = resolve(import.meta.dirname, "..", "..");
  installSignalCleanup();
  try {
    return await runParsedBenchmark(arguments_, root);
  } catch (error) {
    const { code, message } = cliError(error);
    console.error(message);
    return code;
  }
};

/**
@param {number} code
@returns {void}
*/
const setExitCode = function setExitCode(code) {
  process.exitCode = code;
};

const runnerModule = {
  mergeBaselineFixtures,
  parseArguments,
};

if (entryPath(process.argv[1]) === realpathSync(import.meta.filename)) {
  setExitCode(await main(process.argv.slice(2)));
}

export default runnerModule;
