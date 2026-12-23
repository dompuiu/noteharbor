// Process helpers for the benchmark runner: build the Rust server, start an
// Ephemeral API and Vite dev server, and tear every child down reliably.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable unicorn-js/prefer-error-is-error -- TypeScript ES2023 lib does not declare Error.isError. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable eslint/max-statements -- Process startup and cleanup list independent steps. */
/* eslint-disable unicorn-js/try-complexity -- Retry loops guard network probes. */
import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { mkdirSync } from "node:fs";
import net from "node:net";
import nodePath from "node:path";

/** @typedef {import("node:child_process").ChildProcess} ChildProcess */
/** @typedef {{ readonly child: ChildProcess }} ChildHandle */
/** @typedef {{ readonly child: ChildProcess, readonly port: number, readonly url: string }} ServerHandle */
/** @typedef {{ readonly root: string }} RootOptions */
/** @typedef {{ readonly binaryPath: string, readonly dataDir: string }} StartServerOptions */
/** @typedef {{ readonly apiPort: number, readonly uiDirectory: string }} StartViteOptions */

const { join } = nodePath,
  isWindows = process.platform === "win32",
  SERVER_LISTEN = /Server listening on https?:\/\/[^:]+:(?<port>\d+)/,
  HEALTH_TIMEOUT_MS = 30_000,
  POLL_INTERVAL_MS = 100,
  STOP_TIMEOUT_MS = 3000,
  KILL_GRACE_MS = 100;

/** @type {Set<ChildProcess>} */
const children = new Set();

/**
@param {number} milliseconds
@returns {Promise<void>}
*/
const sleep = async function sleep(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
};

/** @returns {Promise<number>} */
const freePort = async function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address === null || typeof address === "string") {
        server.close();
        reject(new Error("freePort: no TCP address"));
        return;
      }
      const { port } = address;
      server.close(() => {
        resolve(port);
      });
    });
  });
};

/**
@param {ChildProcess} child
@param {NodeJS.Signals} signal
@returns {void}
*/
const killTree = function killTree(child, signal) {
  const { pid } = child;
  if (
    pid === undefined ||
    child.exitCode !== null ||
    child.signalCode !== null
  ) {
    return;
  }
  if (isWindows) {
    spawn("taskkill", ["/pid", String(pid), "/T", "/F"], { stdio: "ignore" });
    return;
  }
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
  const pending = [...children];
  for (const child of pending) {
    await stopProcess(child);
  }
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

/**
@param {string} url
@returns {Promise<void>}
*/
const waitForHttp = async function waitForHttp(url) {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;
  let lastError = "no response";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      if (error instanceof Error) {
        lastError = error.message;
      } else {
        lastError = String(error);
      }
    }
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error(`waitForHttp: ${url} did not answer (${lastError})`);
};

/**
@param {StartServerOptions} options
@returns {Promise<ServerHandle>}
*/
const startServer = async function startServer({ binaryPath, dataDir }) {
  const child = spawnChild(binaryPath, [], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      NOTE_HARBOR_DATA_DIR: dataDir,
      PORT: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const stdout = child.stdout,
    stderr = child.stderr;
  if (stdout === null || stderr === null) {
    throw new Error("startServer: pipes are unavailable");
  }
  let stderrText = "";
  stderr.on("data", (chunk) => {
    stderrText += String(chunk);
  });
  /** @type {Promise<number>} */
  const portPromise = new Promise((resolve, reject) => {
      const lines = createInterface({ input: stdout }),
        timer = setTimeout(() => {
          reject(new Error(`startServer: timed out starting\n${stderrText}`));
        }, HEALTH_TIMEOUT_MS);
      lines.on("line", (line) => {
        const match = SERVER_LISTEN.exec(line),
          portText = match?.groups?.port;
        if (portText === undefined) {
          return;
        }

        clearTimeout(timer);
        resolve(Number(portText));
      });
      child.once("exit", (code, signal) => {
        clearTimeout(timer);
        reject(
          new Error(
            `startServer: exited early (${signal ?? code})\n${stderrText}`,
          ),
        );
      });
      child.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
    }),
    port = await portPromise,
    url = `http://127.0.0.1:${port}`;
  try {
    await waitForHttp(`${url}/api/health`);
  } catch (error) {
    await stopProcess(child);
    throw error;
  }
  return { child, port, url };
};

/**
@param {StartViteOptions} options
@returns {Promise<ServerHandle>}
*/
const startVite = async function startVite({ apiPort, uiDirectory }) {
  const port = await freePort(),
    viteScript = join(uiDirectory, "node_modules", "vite", "bin", "vite.js"),
    child = spawnChild(
      process.execPath,
      [
        viteScript,
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--strictPort",
      ],
      {
        cwd: uiDirectory,
        env: {
          ...process.env,
          NOTE_HARBOR_API_PORT: String(apiPort),
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    ),
    stdout = child.stdout,
    stderr = child.stderr;
  if (stdout === null || stderr === null) {
    throw new Error("startVite: pipes are unavailable");
  }
  let output = "";
  stdout.on("data", (chunk) => {
    output += String(chunk);
  });
  stderr.on("data", (chunk) => {
    output += String(chunk);
  });
  const url = `http://127.0.0.1:${port}`;
  try {
    await waitForHttp(`${url}/`);
  } catch (error) {
    await stopProcess(child);
    let detail = String(error);
    if (error instanceof Error) {
      detail = error.message;
    }
    throw new Error(`startVite: ${detail}\n${output}`, { cause: error });
  }
  return { child, port, url };
};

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
  if (isWindows) {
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
