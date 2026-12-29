// Child process tracking and shutdown helpers for the benchmark runner.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable unicorn-js/prefer-error-is-error -- TypeScript ES2023 lib does not declare Error.isError. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Process cleanup lists independent steps. */
import { spawn } from "node:child_process";

/** @typedef {import("node:child_process").ChildProcess} ChildProcess */

const isWindows = process.platform === "win32",
  STOP_TIMEOUT_MS = 3000,
  KILL_GRACE_MS = 100,
  /** @type {Set<ChildProcess>} */
  children = new Set();

/**
@param {import("node:stream").Readable} stream
@returns {{ text: string }}
*/
const captureOutput = function captureOutput(stream) {
  const state = { text: "" };
  stream.on("data", (chunk) => {
    state.text += String(chunk);
  });
  return state;
};

/**
@param {number} milliseconds
@returns {Promise<void>}
*/
const sleep = async function sleep(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
};

/**
@param {ChildProcess} child
@returns {boolean}
*/
const hasExited = function hasExited(child) {
  return (
    child.pid === undefined ||
    child.exitCode !== null ||
    child.signalCode !== null
  );
};

/**
@param {ChildProcess} child
@param {number} pid
@param {NodeJS.Signals} signal
@returns {void}
*/
const signalProcessTree = function signalProcessTree(child, pid, signal) {
  try {
    process.kill(-pid, signal);
  } catch {
    try {
      child.kill(signal);
    } catch {
      // Already gone.
    }
  }
};

/**
@param {ChildProcess} child
@param {NodeJS.Signals} signal
@returns {void}
*/
const killTree = function killTree(child, signal) {
  const { pid } = child;
  if (pid === undefined || hasExited(child)) {
    return;
  }
  if (isWindows) {
    spawn("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" });
    return;
  }
  signalProcessTree(child, pid, signal);
};

/**
@param {ChildProcess} child
@returns {Promise<void>}
*/
const stopProcess = async function stopProcess(child) {
  children.delete(child);
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  /** @type {Promise<void>} */
  const exited = new Promise((resolve) => {
    child.once("exit", () => {
      resolve();
    });
  });
  killTree(child, "SIGTERM");
  await Promise.race([exited, sleep(STOP_TIMEOUT_MS)]);
  killTree(child, "SIGKILL");
  await Promise.race([exited, sleep(KILL_GRACE_MS)]);
};

/** @returns {Promise<void>} */
const stopAllProcesses = async function stopAllProcesses() {
  await Promise.all(
    [...children].map(async (child) => {
      await stopProcess(child);
    }),
  );
};

/**
@param {string} command
@param {readonly string[]} arguments_
@param {import("node:child_process").SpawnOptions} options
@returns {ChildProcess}
*/
const spawnChild = function spawnChild(command, arguments_, options) {
  const child = spawn(command, [...arguments_], {
    ...options,
    detached: !isWindows,
    shell: isWindows && options.shell !== false,
  });
  children.add(child);
  return child;
};

const processChildrenModule = {
  captureOutput,
  sleep,
  spawnChild,
  stopAllProcesses,
  stopProcess,
};

export default processChildrenModule;
