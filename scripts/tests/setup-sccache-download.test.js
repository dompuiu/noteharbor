// Exercise sccache download failures and checksum rejection.
//
// Tests use a synthetic archive and temp binary path, so they never touch the
// Network or the real user cache. Shared helpers live in the sibling support
// Module setup-sccache-support.js.
import { describe, expect, test } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import nodePath from "node:path";
import setupSccache from "../setup-sccache.js";
import setupSccacheSupport from "./setup-sccache-support.js";
import { tmpdir } from "node:os";

/** @typedef {import("../setup-sccache-release.js").Release} Release */
/** @typedef {import("../setup-sccache-release.js").FetchFn} FetchFn */
/** @typedef {import("../setup-sccache-release.js").FetchResult} FetchResult */
/** @typedef {{ readonly binary: string, readonly directory: string, readonly fetchImpl: FetchFn, readonly logs: { readonly push: (line: string) => unknown }, readonly release: Release }} TestCallContext */

const { ensureSccache } = setupSccache,
  { tarEntry, tarGz } = setupSccacheSupport,
  { join } = nodePath,
  SHA256_HEX_LENGTH = 64,
  {
    ensureTestCall,
    fetchArchive,
    fetchNotFound,
    testRelease,
    verifyChecksumMismatch,
    verifyFailedDownload,
  } = {
    /**
    @param {TestCallContext} context
    @returns {Promise<string | undefined>}
    */
    ensureTestCall: async ({ binary, directory, fetchImpl, logs, release }) => {
      const result = ensureSccache({
        arch: "x64",
        env: { NOTE_HARBOR_SCCACHE_BIN: binary },
        fetchImpl,
        home: directory,
        log: (line) => {
          logs.push(line);
        },
        platform: "linux",
        release,
      });
      return result;
    },
    /** @returns {Promise<FetchResult>} */
    fetchArchive: async () => {
      const archive = tarGz([tarEntry("pkg/sccache", Buffer.from("binary"))]),
        returnValue = {
          arrayBuffer: async () => {
            await Promise.resolve();
            return archive;
          },
          ok: true,
          status: 200,
        };
      await Promise.resolve();
      return returnValue;
    },
    /** @returns {Promise<FetchResult>} */
    fetchNotFound: async () => {
      const returnValue = {
        arrayBuffer: async () => {
          await Promise.resolve();
          return new ArrayBuffer(0);
        },
        ok: false,
        status: 404,
      };
      await Promise.resolve();
      return returnValue;
    },
    /**
    @param {string} sha256
    @returns {Release}
    */
    testRelease: (sha256) => {
      const returnValue = {
        asset: "test.tar.gz",
        binary: "sccache",
        sha256,
        url: "https://example.test/test.tar.gz",
      };
      return returnValue;
    },
    /** @returns {Promise<void>} */
    verifyChecksumMismatch: async () => {
      const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
        binary = join(directory, "sccache"),
        logs = /** @type {string[]} */ ([]);
      try {
        const result = await ensureTestCall({
          binary,
          directory,
          fetchImpl: fetchArchive,
          logs,
          release: testRelease("0".repeat(SHA256_HEX_LENGTH)),
        });

        expect(result).toBeUndefined();
        expect(existsSync(binary)).toBe(false);
        expect(logs.at(-1)).toMatch(/checksum mismatch/);
      } finally {
        rmSync(directory, { force: true, recursive: true });
      }
    },
    /** @returns {Promise<void>} */
    verifyFailedDownload: async () => {
      const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
        binary = join(directory, "sccache"),
        logs = /** @type {string[]} */ ([]);
      try {
        const result = await ensureTestCall({
          binary,
          directory,
          fetchImpl: fetchNotFound,
          logs,
          release: testRelease("0".repeat(SHA256_HEX_LENGTH)),
        });

        expect(result).toBeUndefined();
        expect(logs.at(-1)).toMatch(/HTTP 404/);
      } finally {
        rmSync(directory, { force: true, recursive: true });
      }
    },
  };

describe("sccache setup 2", () => {
  test("ensureSccache rejects a checksum mismatch", async () => {
    expect.hasAssertions();

    await verifyChecksumMismatch();
  });

  test("ensureSccache reports a failed download", async () => {
    expect.hasAssertions();

    await verifyFailedDownload();
  });
});
