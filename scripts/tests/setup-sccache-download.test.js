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

const { ensureSccache } = setupSccache,
  { tarEntry, tarGz } = setupSccacheSupport,
  { join } = nodePath,
  SHA256_HEX_LENGTH = 64;

describe("sccache setup 2", () => {
  test("ensureSccache rejects a checksum mismatch", async () => {
    expect.hasAssertions();

    const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
      binary = join(directory, "sccache"),
      archive = tarGz([tarEntry("pkg/sccache", Buffer.from("binary"))]),
      logs = /** @type {string[]} */ ([]);
    try {
      const result = await ensureSccache({
        arch: "x64",
        env: { NOTE_HARBOR_SCCACHE_BIN: binary },
        fetchImpl: async () => {
          const returnValue = {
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
        home: directory,
        log: (line) => {
          logs.push(line);
        },
        platform: "linux",
        release: {
          asset: "test.tar.gz",
          binary: "sccache",
          sha256: "0".repeat(SHA256_HEX_LENGTH),
          url: "https://example.test/test.tar.gz",
        },
      });

      expect(result).toBeUndefined();
      expect(existsSync(binary)).toBe(false);
      expect(logs.at(-1)).toMatch(/checksum mismatch/);
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });

  test("ensureSccache reports a failed download", async () => {
    expect.hasAssertions();

    const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
      binary = join(directory, "sccache"),
      logs = /** @type {string[]} */ ([]);
    try {
      const result = await ensureSccache({
        arch: "x64",
        env: { NOTE_HARBOR_SCCACHE_BIN: binary },
        fetchImpl: async () => {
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
        home: directory,
        log: (line) => {
          logs.push(line);
        },
        platform: "linux",
        release: {
          asset: "test.tar.gz",
          binary: "sccache",
          sha256: "0".repeat(SHA256_HEX_LENGTH),
          url: "https://example.test/test.tar.gz",
        },
      });

      expect(result).toBeUndefined();
      expect(logs.at(-1)).toMatch(/HTTP 404/);
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });
});
