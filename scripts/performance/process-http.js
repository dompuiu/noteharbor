// Network helpers for the benchmark's local API and Vite servers.

/* eslint-disable typescript/prefer-readonly-parameter-types -- Playwright, SQLite, and child-process handles are mutable APIs. */
/* eslint-disable eslint/one-var -- Individual JSDoc-annotated declarations keep checkJs types bound to each function. */
/* eslint-disable unicorn-js/prefer-error-is-error -- TypeScript ES2023 lib does not declare Error.isError. */
import net from "node:net";

import processChildrenModule from "./process-children.js";

const { sleep } = processChildrenModule,
  HEALTH_TIMEOUT_MS = 30_000,
  POLL_INTERVAL_MS = 100;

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
@param {unknown} error
@returns {string}
*/
const errorMessage = function errorMessage(error) {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
};

/**
@param {string} url
@returns {Promise<{ readonly lastError: string, readonly ok: boolean }>}
*/
const readHttpResponse = async function readHttpResponse(url) {
  const response = await fetch(url);
  if (response.ok) {
    return { lastError: "", ok: true };
  }
  return { lastError: `HTTP ${response.status}`, ok: false };
};

/**
@param {string} url
@returns {Promise<{ readonly lastError: string, readonly ok: boolean }>}
*/
const probeHttp = async function probeHttp(url) {
  try {
    return await readHttpResponse(url);
  } catch (error) {
    return { lastError: errorMessage(error), ok: false };
  }
};

/**
@param {string} url
@param {number} [deadline]
@returns {Promise<void>}
*/
const waitForHttp = async function waitForHttp(
  url,
  deadline = Date.now() + HEALTH_TIMEOUT_MS,
) {
  const { lastError, ok } = await probeHttp(url);
  if (ok) {
    return;
  }
  if (Date.now() >= deadline) {
    throw new Error(`waitForHttp: ${url} did not answer (${lastError})`);
  }
  await sleep(POLL_INTERVAL_MS);
  await waitForHttp(url, deadline);
};

const processHttpModule = {
  freePort,
  waitForHttp,
};

export default processHttpModule;
