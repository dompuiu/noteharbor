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
    cargoSpawnAfterClean,
    commandSpawn,
    errorStatus,
    fakeMissingSccache,
    fakeSpawn,
    noInstall,
    testDirectoryCases,
  } = {
    /**
    @param {SpawnCall} call
    @returns {void}
    */
    assertSccacheCargoCall: (call) => {
      expect({
        args: call.args,
        command: call.command,
        env: {
          CARGO_INCREMENTAL: call.options.env.CARGO_INCREMENTAL,
          CARGO_TARGET_DIR: call.options.env.CARGO_TARGET_DIR,
          RUSTC_WRAPPER: call.options.env.RUSTC_WRAPPER,
          SCCACHE_BASEDIRS: call.options.env.SCCACHE_BASEDIRS,
          SCCACHE_DIR: call.options.env.SCCACHE_DIR,
        },
        stdio: call.options.stdio,
      }).toStrictEqual({
        args: ["clippy", "--workspace"],
        command: "cargo",
        env: {
          CARGO_INCREMENTAL: undefined,
          CARGO_TARGET_DIR: undefined,
          RUSTC_WRAPPER: "sccache",
          SCCACHE_BASEDIRS: ROOT,
          SCCACHE_DIR: resolve("/tmp/sccache"),
        },
        stdio: "inherit",
      });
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
    /** @returns {undefined} */
    noInstall: () => {},
    /** @param {string} leaf */
    testDirectoryCases: (leaf) => {
      const returnValue =
        /** @type {Array<[string, CacheOptions, string]>} */ ([
          [
            "falls back to XDG_CACHE_HOME on Linux and macOS",
            {
              env: { XDG_CACHE_HOME: "/tmp/cache-home" },
              home: HOME,
              platform: "linux",
            },
            join("/tmp/cache-home", "noteharbor", leaf),
          ],
          [
            "falls back to ~/.cache when XDG_CACHE_HOME is unset",
            { env: {}, home: HOME, platform: "darwin" },
            join(HOME, ".cache", "noteharbor", leaf),
          ],
          [
            "uses LOCALAPPDATA on Windows",
            {
              env: { LOCALAPPDATA: "/tmp/local-app-data" },
              home: HOME,
              platform: "win32",
            },
            join("/tmp/local-app-data", "noteharbor", leaf),
          ],
          [
            "falls back to AppData/Local on Windows",
            { env: {}, home: HOME, platform: "win32" },
            join(HOME, "AppData", "Local", "noteharbor", leaf),
          ],
        ]);
      return returnValue;
    },
  },
  moduleExports = {
    CACHE_ENV,
    CARGO_FAILURE_STATUS,
    CLI,
    HOME,
    assertSccacheCargoCall,
    cargoSpawnAfterClean,
    commandSpawn,
    errorStatus,
    fakeMissingSccache,
    fakeSpawn,
    noInstall,
    testDirectoryCases,
  };

export default moduleExports;
