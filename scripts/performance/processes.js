// Process helpers for the benchmark runner: build the Rust server, start an
// Ephemeral API and Vite dev server, and tear every child down reliably.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Process startup and cleanup list independent steps. */
import { mkdirSync } from "node:fs";
import nodePath from "node:path";
import { spawnSync } from "node:child_process";

import processChildrenModule from "./process-children.js";
import processServersModule from "./process-servers.js";

/** @typedef {{ readonly root: string }} RootOptions */
/** @typedef {{ readonly binaryPath: string, readonly dataDir: string }} StartServerOptions */
/** @typedef {import("./process-servers.js").ServerHandle} ServerHandle */

const { join } = nodePath,
  { sleep, stopAllProcesses, stopProcess } = processChildrenModule,
  { startServer, startVite } = processServersModule;

/**
@param {RootOptions} options
@returns {void}
*/
const buildServer = function buildServer({ root }) {
  const result = spawnSync("cargo", ["build", "-p", "editor_server_rust"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.error !== undefined) {
    throw result.error;
  }
  if (result.status === 0) {
    return;
  }
  const output = `${result.stdout}${result.stderr}`.trim();
  throw new Error(`cargo build failed (${result.status}):\n${output}`);
};

/**
@param {RootOptions} options
@returns {string}
*/
const serverBinaryPath = function serverBinaryPath({ root }) {
  let name = "editor_server_rust";
  if (process.platform === "win32") {
    name = "editor_server_rust.exe";
  }
  return join(root, "target", "debug", name);
};

/**
@param {StartServerOptions} options
@returns {Promise<void>}
*/
const initializeSchema = async function initializeSchema({
  binaryPath,
  dataDir,
}) {
  mkdirSync(dataDir, { recursive: true });
  const server = await startServer({ binaryPath, dataDir });
  await stopProcess(server.child);
};

const processesModule = {
  buildServer,
  initializeSchema,
  serverBinaryPath,
  sleep,
  startServer,
  startVite,
  stopAllProcesses,
  stopProcess,
};

export default processesModule;
