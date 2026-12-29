// Start the benchmark's Vite dev or production preview servers.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Process startup lists independent steps. */
/* eslint-disable unicorn-js/prefer-error-is-error -- TypeScript ES2023 lib does not declare Error.isError. */
/* eslint-disable unicorn-js/try-complexity -- Startup guards wrap health probes. */
import nodePath from "node:path";

import processChildrenModule from "./process-children.js";
import processHttpModule from "./process-http.js";

/** @typedef {import("node:child_process").ChildProcess} ChildProcess */
/** @typedef {{ readonly child: ChildProcess, readonly port: number, readonly url: string }} ServerHandle */
/** @typedef {"dev" | "preview"} ViteMode */
/** @typedef {{ readonly apiPort: number, readonly uiDirectory: string }} StartViteOptions */
/** @typedef {{ readonly apiPort: number, readonly mode?: ViteMode, readonly port: number, readonly uiDirectory: string }} SpawnViteProcessOptions */
/** @typedef {{ readonly apiPort: number, readonly mode?: ViteMode, readonly uiDirectory: string }} SpawnViteOptions */
/** @typedef {{ readonly apiPort: number, readonly label: string, readonly mode: ViteMode, readonly uiDirectory: string }} StartViteServerOptions */
/** @typedef {{ readonly child: ChildProcess, readonly output: { text: string }, readonly port: number, readonly url: string }} ViteProcess */

const { join } = nodePath,
  { captureOutput, spawnChild, stopProcess } = processChildrenModule,
  { freePort, waitForHttp } = processHttpModule,
  VITE_BIN = join("node_modules", "vite", "bin", "vite.js");

/**
@param {number} apiPort
@param {string} uiDirectory
@returns {import("node:child_process").SpawnOptions}
*/
const viteSpawnOptions = function viteSpawnOptions(apiPort, uiDirectory) {
  return {
    cwd: uiDirectory,
    env: { ...process.env, NOTE_HARBOR_API_PORT: String(apiPort) },
    stdio: ["ignore", "pipe", "pipe"],
  };
};

/**
@param {{ readonly mode?: ViteMode, readonly port: number, readonly uiDirectory: string }} options
@returns {readonly string[]}
*/
const viteArguments = function viteArguments({
  mode = "dev",
  port,
  uiDirectory,
}) {
  /** @type {string[]} */
  const command = [];
  if (mode === "preview") {
    command.push("preview");
  }
  return [
    join(uiDirectory, VITE_BIN),
    ...command,
    "--host",
    "127.0.0.1",
    "--port",
    String(port),
    "--strictPort",
  ];
};

/**
@param {ChildProcess} child
@returns {{ text: string }}
*/
const attachViteOutput = function attachViteOutput(child) {
  const { stderr, stdout } = child;
  if (stdout === null || stderr === null) {
    throw new Error("startVite: pipes are unavailable");
  }
  const output = captureOutput(stdout);
  stderr.on("data", (chunk) => {
    output.text += String(chunk);
  });
  return output;
};

/**
@param {SpawnViteProcessOptions} options
@returns {{ readonly child: ChildProcess, readonly output: { text: string } }}
*/
const spawnViteProcess = function spawnViteProcess({
  apiPort,
  mode,
  port,
  uiDirectory,
}) {
  const child = spawnChild(
    process.execPath,
    viteArguments({ mode, port, uiDirectory }),
    viteSpawnOptions(apiPort, uiDirectory),
  );
  return { child, output: attachViteOutput(child) };
};

/**
@param {SpawnViteOptions} options
@returns {Promise<ViteProcess>}
*/
const spawnVite = async function spawnVite({
  apiPort,
  mode = "dev",
  uiDirectory,
}) {
  const port = await freePort(),
    { child, output } = spawnViteProcess({
      apiPort,
      mode,
      port,
      uiDirectory,
    });
  return { child, output, port, url: `http://127.0.0.1:${port}` };
};

/**
@param {unknown} error
@param {string} output
@param {string} label
@returns {Error}
*/
const viteStartError = function viteStartError(error, output, label) {
  let detail = String(error);
  if (error instanceof Error) {
    detail = error.message;
  }
  return new Error(`${label}: ${detail}\n${output}`, { cause: error });
};

/**
@param {StartViteServerOptions} options
@returns {Promise<ServerHandle>}
*/
const startViteServer = async function startViteServer({
  apiPort,
  label,
  mode,
  uiDirectory,
}) {
  const { child, output, port, url } = await spawnVite({
    apiPort,
    mode,
    uiDirectory,
  });
  try {
    await waitForHttp(`${url}/`);
  } catch (error) {
    await stopProcess(child);
    throw viteStartError(error, output.text, label);
  }
  return { child, port, url };
};

/**
@param {StartViteOptions} options
@returns {Promise<ServerHandle>}
*/
const startVite = async function startVite(options) {
  return startViteServer({
    apiPort: options.apiPort,
    label: "startVite",
    mode: "dev",
    uiDirectory: options.uiDirectory,
  });
};

/**
@param {StartViteOptions} options
@returns {Promise<ServerHandle>}
*/
const startPreview = async function startPreview(options) {
  return startViteServer({
    apiPort: options.apiPort,
    label: "startPreview",
    mode: "preview",
    uiDirectory: options.uiDirectory,
  });
};

const processViteModule = {
  startPreview,
  startVite,
};

export default processViteModule;
