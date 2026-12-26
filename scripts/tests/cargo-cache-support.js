// Shared helpers and constants for the cargo cache test suites.
//
// `pnpm test:scripts` runs these suites. The helpers pass env, platform, and
// Home explicitly so they never read or write the real cache.
import { expect } from "vitest";
import { fileURLToPath } from "node:url";
import nodePath from "node:path";

/** @typedef {import("../cargo-cache.js").CacheOptions} CacheOptions */
/** @typedef {import("../cargo-cache.js").Spawn} Spawn */
/** @typedef {import("../cargo-cache.js").SpawnCall} SpawnCall */
/** @typedef {import("../cargo-cache.js").SpawnResult} SpawnResult */

const { join, resolve } = nodePath,
  HOME = "/home/agent",
  ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url))),
  okSpawnResult = { status: 0, stdout: "sccache 0.21.0\n" },
  missingSccacheResult = { status: 0 },
  CACHE_ENV = {
    NOTE_HARBOR_CARGO_TARGET: "/tmp/cache",
    NOTE_HARBOR_SCCACHE_BIN: "/tmp/missing-sccache",
  },
  CLI = fileURLToPath(new URL("../cargo-cache.js", import.meta.url)),
  CARGO_FAILURE_STATUS = 101,
  {
    assertSccacheCargoCall,
    cacheOptions,
    cargoSpawnAfterClean,
    commandSpawn,
    directoryCase,
    envSummary,
    errorStatus,
    fakeMissingSccache,
    fakeSpawn,
    linuxDirectoryCases,
    noInstall,
    testDirectoryCases,
    windowsDirectoryCases,
  } = {
    /**
    @param {SpawnCall} call
    @returns {void}
    */
    assertSccacheCargoCall: (call) => {
      expect({
        args: call.args,
        command: call.command,
        env: envSummary(call.options.env),
        stdio: call.options.stdio,
      }).toStrictEqual({
        args: ["clippy", "--workspace"],
        command: "cargo",
        env: envSummary({
          CARGO_INCREMENTAL: undefined,
          CARGO_TARGET_DIR: undefined,
          RUSTC_WRAPPER: "sccache",
          SCCACHE_BASEDIRS: ROOT,
          SCCACHE_DIR: resolve("/tmp/sccache"),
        }),
        stdio: "inherit",
      });
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {NodeJS.Platform} platform
    @returns {CacheOptions}
    */
    cacheOptions: (environment, platform) => {
      const returnValue = {
        env: environment,
        home: HOME,
        platform,
      };
      return returnValue;
    },
    /**
    @param {SpawnResult} result
    @returns {Spawn}
    */
    cargoSpawnAfterClean: (result) => {
      /** @type {Spawn} */
      const spawn = (_command, arguments_) => {
        if (arguments_[0] === "clean") {
          return { status: 0 };
        }
        return result;
      };
      return spawn;
    },
    /**
    @param {{ readonly push: (call: SpawnCall) => number }} calls
    @param {Readonly<Record<string, SpawnResult | undefined>>} responses
    @returns {Spawn}
    */
    commandSpawn: (calls, responses) => {
      /** @type {Spawn} */
      const spawn = (command, arguments_, options) => {
        calls.push({ args: arguments_, command, options });
        return responses[command] ?? { status: 0 };
      };
      return spawn;
    },
    /**
    @param {string} name
    @param {CacheOptions} options
    @param {string} expected
    @returns {[string, CacheOptions, string]}
    */
    directoryCase: (name, options, expected) => [name, options, expected],
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @returns {{ readonly CARGO_INCREMENTAL: string | undefined, readonly CARGO_TARGET_DIR: string | undefined, readonly RUSTC_WRAPPER: string | undefined, readonly SCCACHE_BASEDIRS: string | undefined, readonly SCCACHE_DIR: string | undefined }}
    */
    envSummary: (environment) => {
      const returnValue = {
        CARGO_INCREMENTAL: environment.CARGO_INCREMENTAL,
        CARGO_TARGET_DIR: environment.CARGO_TARGET_DIR,
        RUSTC_WRAPPER: environment.RUSTC_WRAPPER,
        SCCACHE_BASEDIRS: environment.SCCACHE_BASEDIRS,
        SCCACHE_DIR: environment.SCCACHE_DIR,
      };
      return returnValue;
    },
    /**
    @param {unknown} error
    @returns {number}
    */
    errorStatus: (error) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof error.status === "number"
      ) {
        return error.status;
      }
      return -1;
    },
    /**
    @param {SpawnResult} [result]
    @returns {{ calls: SpawnCall[], spawn: Spawn }}
    */
    fakeMissingSccache: (result = missingSccacheResult) => {
      const calls = /** @type {SpawnCall[]} */ ([]),
        spawn = /** @type {Spawn} */ (
          (command, arguments_, options) => {
            calls.push({ args: arguments_, command, options });
            if (command === "sccache") {
              return { error: new Error("sccache is not on PATH") };
            }
            return result;
          }
        );
      return { calls, spawn };
    },
    /**
    @param {SpawnResult} [result]
    @returns {{ calls: SpawnCall[], spawn: Spawn }}
    */
    fakeSpawn: (result = okSpawnResult) => {
      const calls = /** @type {SpawnCall[]} */ ([]),
        spawn = /** @type {Spawn} */ (
          (command, arguments_, options) => {
            calls.push({ args: arguments_, command, options });
            return result;
          }
        );
      return { calls, spawn };
    },
    /**
    @param {string} leaf
    @returns {Array<[string, CacheOptions, string]>}
    */
    linuxDirectoryCases: (leaf) => {
      const returnValue = [
        directoryCase(
          "falls back to XDG_CACHE_HOME on Linux and macOS",
          cacheOptions({ XDG_CACHE_HOME: "/tmp/cache-home" }, "linux"),
          join("/tmp/cache-home", "noteharbor", leaf),
        ),
        directoryCase(
          "falls back to ~/.cache when XDG_CACHE_HOME is unset",
          cacheOptions({}, "darwin"),
          join(HOME, ".cache", "noteharbor", leaf),
        ),
      ];
      return returnValue;
    },
    /** @returns {undefined} */
    noInstall: () => {
      /* No-op. */
    },
    /** @param {string} leaf */
    testDirectoryCases: (leaf) => {
      const returnValue = [
        ...linuxDirectoryCases(leaf),
        ...windowsDirectoryCases(leaf),
      ];
      return returnValue;
    },
    /** @param {string} leaf @returns {Array<[string, CacheOptions, string]>} */
    windowsDirectoryCases: (leaf) => {
      const returnValue = [
        directoryCase(
          "uses LOCALAPPDATA on Windows",
          cacheOptions({ LOCALAPPDATA: "/tmp/local-app-data" }, "win32"),
          join("/tmp/local-app-data", "noteharbor", leaf),
        ),
        directoryCase(
          "falls back to AppData/Local on Windows",
          cacheOptions({}, "win32"),
          join(HOME, "AppData", "Local", "noteharbor", leaf),
        ),
      ];
      return returnValue;
    },
  },
  moduleExports = {
    CACHE_ENV,
    CARGO_FAILURE_STATUS,
    CLI,
    HOME,
    assertSccacheCargoCall,
    cacheOptions,
    cargoSpawnAfterClean,
    commandSpawn,
    directoryCase,
    errorStatus,
    fakeMissingSccache,
    fakeSpawn,
    noInstall,
    testDirectoryCases,
  };

export default moduleExports;
