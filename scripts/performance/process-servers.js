// Start the benchmark's Rust API and Vite servers and expose their URLs.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable unicorn-js/prefer-error-is-error -- TypeScript ES2023 lib does not declare Error.isError. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Process startup lists independent steps. */
/* eslint-disable unicorn-js/try-complexity -- Startup guards wrap health probes. */
import { createInterface } from "node:readline";

import processChildrenModule from "./process-children.js";
import processHttpModule from "./process-http.js";

/** @typedef {import("node:child_process").ChildProcess} ChildProcess */
/** @typedef {{ readonly child: ChildProcess, readonly port: number, readonly url: string }} ServerHandle */
/** @typedef {{ readonly binaryPath: string, readonly dataDir: string }} StartServerOptions */
/** @typedef {{ readonly child: ChildProcess, readonly stderr: { text: string }, readonly stdout: ChildProcess["stdout"] }} ServerProcess */

const { captureOutput, spawnChild, stopProcess } = processChildrenModule,
  { waitForHttp } = processHttpModule,
  SERVER_LISTEN = /Server listening on https?:\/\/[^:]+:(?<port>\d+)/,
  HEALTH_TIMEOUT_MS = 30_000;

/**
@param {StartServerOptions} options
@returns {import("node:child_process").SpawnOptions}
*/
const serverSpawnOptions = function serverSpawnOptions({ dataDir }) {
  return {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      NOTE_HARBOR_DATA_DIR: dataDir,
      PORT: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  };
};

/**
@param {{ text: string }} stderr
@returns {Error}
*/
const serverTimeoutError = function serverTimeoutError(stderr) {
  return new Error(`startServer: timed out starting\n${stderr.text}`);
};

/**
@param {string} line
@param {{ readonly resolve: (port: number) => void, readonly timer: NodeJS.Timeout }} session
@returns {void}
*/
const resolveServerPort = function resolveServerPort(line, session) {
  const match = SERVER_LISTEN.exec(line),
    portText = match?.groups?.port;
  if (portText === undefined) {
    return;
  }
  clearTimeout(session.timer);
  session.resolve(Number(portText));
};

/**
@param {string | number | null} reason
@param {{ readonly reject: (error: Error) => void, readonly stderr: { text: string }, readonly timer: NodeJS.Timeout }} session
@returns {void}
*/
const rejectServerEarly = function rejectServerEarly(reason, session) {
  clearTimeout(session.timer);
  session.reject(
    new Error(`startServer: exited early (${reason})\n${session.stderr.text}`),
  );
};

/**
@param {{ readonly child: ChildProcess, readonly lines: import("node:readline").Interface, readonly session: { readonly reject: (error: Error) => void, readonly resolve: (port: number) => void, readonly stderr: { text: string }, readonly timer: NodeJS.Timeout } }} input
@returns {void}
*/
const attachServerPortHandlers = function attachServerPortHandlers({
  child,
  lines,
  session,
}) {
  lines.on("line", (line) => {
    resolveServerPort(line, session);
  });
  child.once("exit", (code, signal) => {
    rejectServerEarly(signal ?? code, session);
  });
  child.once("error", (error) => {
    clearTimeout(session.timer);
    session.reject(error);
  });
};

/**
@param {{ readonly child: ChildProcess, readonly lines: import("node:readline").Interface, readonly stderr: { text: string } }} input
@returns {Promise<number>}
*/
const serverPortPromise = async function serverPortPromise({
  child,
  lines,
  stderr,
}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(serverTimeoutError(stderr));
    }, HEALTH_TIMEOUT_MS);
    const session = { reject, resolve, stderr, timer };
    attachServerPortHandlers({ child, lines, session });
  });
};

/**
@param {ServerProcess} processInfo
@returns {Promise<number>}
*/
const waitForServerPort = async function waitForServerPort({
  child,
  stderr,
  stdout,
}) {
  if (stdout === null) {
    throw new Error("startServer: pipes are unavailable");
  }
  const lines = createInterface({ input: stdout });
  return serverPortPromise({ child, lines, stderr });
};

/**
@param {StartServerOptions} options
@returns {{ readonly child: ChildProcess, readonly stderr: { text: string }, readonly stdout: ChildProcess["stdout"] }}
*/
const spawnServerProcess = function spawnServerProcess(options) {
  const child = spawnChild(options.binaryPath, [], serverSpawnOptions(options));
  if (child.stderr === null) {
    throw new Error("startServer: pipes are unavailable");
  }
  return { child, stderr: captureOutput(child.stderr), stdout: child.stdout };
};

/**
@param {StartServerOptions} options
@returns {Promise<ServerHandle>}
*/
const startServer = async function startServer(options) {
  const { child, stderr, stdout } = spawnServerProcess(options),
    port = await waitForServerPort({ child, stderr, stdout }),
    url = `http://127.0.0.1:${port}`;
  try {
    await waitForHttp(`${url}/api/health`);
  } catch (error) {
    await stopProcess(child);
    throw error;
  }
  return { child, port, url };
};

const processServersModule = {
  startServer,
};

export default processServersModule;
