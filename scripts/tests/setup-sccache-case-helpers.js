// Shared helpers for the sccache download and reuse test cases.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { expect } from "vitest";
import nodePath from "node:path";
import setupSccache from "../setup-sccache.js";
import setupSccacheSupport from "./setup-sccache-support.js";
import { tmpdir } from "node:os";

/** @typedef {import("../setup-sccache-release.js").Release} Release */
/** @typedef {import("../setup-sccache-release.js").FetchFn} FetchFn */
/** @typedef {import("../setup-sccache-tar.js").ReadonlyBuffer} ReadonlyBuffer */
/** @typedef {{ readonly archive: Readonly<ArrayLike<number>>, readonly binary: string, readonly directory: string, readonly logs: { readonly push: (line: string) => unknown }, readonly onRequest: (url: string) => void, readonly release: Release }} DownloadContext */
/** @typedef {{ readonly archive: ReadonlyBuffer, readonly binary: string, readonly directory: string, readonly logs: { readonly push: (line: string) => unknown }, readonly release: Release }} ReplaceContext */

const { ensureSccache, extractTarGzFile, sccacheRelease } = setupSccache,
  { assertDownloadedBinary, requireRelease, sha256, tarEntry, tarGz } =
    setupSccacheSupport,
  { join } = nodePath,
  {
    checkReuse,
    ensureReplacement,
    ensureTestDownload,
    fetchArchive,
    fetchShouldNotRun,
    makeArchive,
    makeBrokenBinary,
    makeExistingBinary,
    noop,
    pushLogger,
    testRelease,
    verifyDownload,
    verifyExtractMissing,
    verifyExtractNamed,
    verifyReleaseMap,
    verifyReplace,
    verifyReuse,
    withTempDirectory,
  } = {
    /**
    @param {string} directory
    @returns {Promise<void>}
    */
    checkReuse: async (directory) => {
      let probed = "";
      const binary = makeExistingBinary(directory),
        result = await ensureSccache({
          arch: "x64",
          env: { NOTE_HARBOR_SCCACHE_BIN: binary },
          fetchImpl: fetchShouldNotRun,
          home: directory,
          log: noop,
          platform: "linux",
          spawn: (command) => {
            probed = command;
            return { status: 0, stdout: "sccache 0.21.0\n" };
          },
        });

      expect(result).toBe(binary);
      expect(probed).toBe(binary);
    },
    /**
    @param {ReplaceContext} context
    @returns {Promise<string | undefined>}
    */
    ensureReplacement: async (context) => {
      const { archive, binary, directory, logs, release } = context,
        result = await ensureSccache({
          arch: "x64",
          env: { NOTE_HARBOR_SCCACHE_BIN: binary },
          fetchImpl: fetchArchive(archive, noop),
          home: directory,
          log: pushLogger(logs),
          platform: "linux",
          release,
          spawn: () => ({ error: new Error("not executable") }),
        });
      return result;
    },
    /**
    @param {DownloadContext} context
    @returns {Promise<string | undefined>}
    */
    ensureTestDownload: async (context) => {
      const { archive, binary, directory, logs, onRequest, release } = context,
        result = await ensureSccache({
          arch: "x64",
          env: { NOTE_HARBOR_SCCACHE_BIN: binary },
          fetchImpl: fetchArchive(archive, onRequest),
          home: directory,
          log: pushLogger(logs),
          platform: "linux",
          release,
        });
      return result;
    },
    /**
    @param {Readonly<ArrayLike<number>>} archive
    @param {(url: string) => void} onRequest
    @returns {FetchFn}
    */
    fetchArchive: (archive, onRequest) => {
      const fetchImpl = /** @type {FetchFn} */ (
        async (url) => {
          onRequest(url);
          await Promise.resolve();
          const bytes = Uint8Array.from(archive),
            returnValue = {
              arrayBuffer: async () => {
                await Promise.resolve();
                return bytes;
              },
              ok: true,
              status: 200,
            };
          await Promise.resolve();
          return returnValue;
        }
      );
      return fetchImpl;
    },
    /** @returns {Promise<never>} */
    fetchShouldNotRun: async () => {
      await Promise.resolve();
      throw new Error("fetch should not run");
    },
    /**
    @param {string} content
    @returns {Buffer}
    */
    makeArchive: (content) => {
      const returnValue = tarGz([
        tarEntry("sccache-v0.21.0/sccache", Buffer.from(content)),
      ]);
      return returnValue;
    },
    /**
    @param {string} directory
    @returns {string}
    */
    makeBrokenBinary: (directory) => {
      const binary = join(directory, "sccache");
      writeFileSync(binary, "broken");
      return binary;
    },
    /**
    @param {string} directory
    @returns {string}
    */
    makeExistingBinary: (directory) => {
      const binary = join(directory, "sccache");
      writeFileSync(binary, "existing");
      return binary;
    },
    /** @returns {undefined} */
    noop: () => {
      /* No-op. */
    },
    /**
    @param {{ readonly push: (line: string) => unknown }} logs
    @returns {(line: string) => void}
    */
    pushLogger: (logs) => {
      const returnValue = (/** @type {string} */ line) => {
        logs.push(line);
      };
      return returnValue;
    },
    /**
    @param {ReadonlyBuffer} archive
    @returns {Release}
    */
    testRelease: (archive) => {
      const returnValue = {
        asset: "test.tar.gz",
        binary: "sccache",
        sha256: sha256(archive),
        url: "https://example.test/test.tar.gz",
      };
      return returnValue;
    },
    /** @returns {Promise<void>} */
    verifyDownload: async () => {
      await withTempDirectory(async (directory) => {
        let requested = "";
        const binary = join(directory, "sccache"),
          archive = makeArchive("#!/bin/sh\n"),
          release = testRelease(archive),
          logs = /** @type {string[]} */ ([]),
          result = await ensureTestDownload({
            archive,
            binary,
            directory,
            logs,
            onRequest: (url) => {
              requested = url;
            },
            release,
          });
        assertDownloadedBinary({ binary, logs, release, requested, result });
      });
    },
    /** @returns {void} */
    verifyExtractMissing: () => {
      const archive = tarGz([tarEntry("pkg/other", Buffer.from("other"))]);

      expect(() => extractTarGzFile(archive, "sccache")).toThrow(
        /did not contain sccache/,
      );
    },
    /** @returns {void} */
    verifyExtractNamed: () => {
      const archive = tarGz([
        tarEntry("sccache-v0.21.0/README.md", Buffer.from("readme")),
        tarEntry("sccache-v0.21.0/sccache", Buffer.from("binary bytes")),
      ]);

      expect(extractTarGzFile(archive, "sccache").toString("utf8")).toBe(
        "binary bytes",
      );
    },
    /** @returns {void} */
    verifyReleaseMap: () => {
      const linux = requireRelease(sccacheRelease("linux", "x64")),
        arm64 = requireRelease(sccacheRelease("win32", "arm64")),
        x64 = requireRelease(sccacheRelease("win32", "x64"));

      expect([linux.asset, arm64.asset]).toStrictEqual([
        "sccache-v0.21.0-x86_64-unknown-linux-musl.tar.gz",
        "sccache-v0.21.0-aarch64-pc-windows-msvc.tar.gz",
      ]);
      expect(linux.url).toBe(
        "https://github.com/mozilla/sccache/releases/download/v0.21.0/" +
          "sccache-v0.21.0-x86_64-unknown-linux-musl.tar.gz",
      );
      expect([linux.binary, x64.binary]).toStrictEqual([
        "sccache",
        "sccache.exe",
      ]);
    },
    /** @returns {Promise<void>} */
    verifyReplace: async () => {
      await withTempDirectory(async (directory) => {
        const binary = makeBrokenBinary(directory),
          archive = makeArchive("replacement"),
          release = testRelease(archive),
          logs = /** @type {string[]} */ ([]),
          result = await ensureReplacement({
            archive,
            binary,
            directory,
            logs,
            release,
          });

        expect(result).toBe(binary);
        expect(readFileSync(binary, "utf8")).toBe("replacement");
        expect(logs[0]).toMatch(/downloading sccache/);
      });
    },
    /** @returns {Promise<void>} */
    verifyReuse: async () => {
      await withTempDirectory(checkReuse);
    },
    /**
    @param {(directory: string) => Promise<void>} run
    @returns {Promise<void>}
    */
    withTempDirectory: async (run) => {
      const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-"));
      try {
        await run(directory);
      } finally {
        rmSync(directory, { force: true, recursive: true });
      }
    },
  },
  moduleExports = {
    verifyDownload,
    verifyExtractMissing,
    verifyExtractNamed,
    verifyReleaseMap,
    verifyReplace,
    verifyReuse,
  };

export default moduleExports;
