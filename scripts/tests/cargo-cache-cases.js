// Shared test cases for the cargo cache environment and directory suites.
import cargoCache from "../cargo-cache.js";
import cargoCacheSupport from "./cargo-cache-support.js";
import { expect } from "vitest";
import main from "../cargo-gate.js";
import nodePath from "node:path";

/** @typedef {import("../cargo-cache.js").CacheOptions} CacheOptions */
/** @typedef {import("../cargo-cache.js").SpawnCall} SpawnCall */

const { resolve } = nodePath,
  { CACHE_ENV, cacheOptions, directoryCase, fakeMissingSccache, noInstall } =
    cargoCacheSupport,
  { sccacheEnvironment } = cargoCache,
  sccacheDirectoryCases =
    /** @type {Array<[string, CacheOptions, string]>} */ ([
      directoryCase(
        "NOTE_HARBOR_SCCACHE_DIR wins over SCCACHE_DIR",
        cacheOptions(
          {
            NOTE_HARBOR_SCCACHE_DIR: "/tmp/note-harbor-sccache",
            SCCACHE_DIR: "/tmp/other-sccache",
          },
          "linux",
        ),
        resolve("/tmp/note-harbor-sccache"),
      ),
      directoryCase(
        "uses an already-set SCCACHE_DIR",
        cacheOptions({ SCCACHE_DIR: "/tmp/other-sccache" }, "linux"),
        resolve("/tmp/other-sccache"),
      ),
    ]),
  targetDirectoryCases = /** @type {Array<[string, CacheOptions, string]>} */ ([
    directoryCase(
      "NOTE_HARBOR_CARGO_TARGET wins over CARGO_TARGET_DIR",
      cacheOptions(
        {
          CARGO_TARGET_DIR: "/tmp/other-target",
          NOTE_HARBOR_CARGO_TARGET: "/tmp/note-harbor-target",
        },
        "linux",
      ),
      resolve("/tmp/note-harbor-target"),
    ),
    directoryCase(
      "uses an already-set CARGO_TARGET_DIR",
      cacheOptions({ CARGO_TARGET_DIR: "/tmp/other-target" }, "linux"),
      resolve("/tmp/other-target"),
    ),
  ]),
  {
    expectedSccacheEnvironment,
    runCargoWithoutSccache,
    sccacheEnvironmentSnapshot,
    verifyMainCleansMembers,
    verifySccacheEnvironment,
  } = {
    /** @returns {{ readonly CARGO_INCREMENTAL: undefined, readonly CARGO_TARGET_DIR: undefined, readonly PATH: string, readonly RUSTC_WRAPPER: string, readonly SCCACHE_ALLOW_INCREMENTAL: string, readonly SCCACHE_BASEDIRS: string, readonly SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS: string, readonly SCCACHE_DIR: string }} */
    expectedSccacheEnvironment: () => {
      const returnValue = {
        CARGO_INCREMENTAL: undefined,
        CARGO_TARGET_DIR: undefined,
        PATH: "/bin",
        RUSTC_WRAPPER: "sccache",
        SCCACHE_ALLOW_INCREMENTAL: "cache",
        SCCACHE_BASEDIRS: "/work/tree",
        SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS:
          "CARGO_MANIFEST_DIR,CARGO_MANIFEST_PATH",
        SCCACHE_DIR: "/tmp/sccache",
      };
      return returnValue;
    },
    /** @returns {{ readonly calls: readonly SpawnCall[], readonly code: number }} */
    runCargoWithoutSccache: () => {
      const { calls, spawn } = fakeMissingSccache(),
        code = main(["clippy", "--workspace"], {
          env: CACHE_ENV,
          install: noInstall,
          members: ["a", "b"],
          spawn,
        });
      return { calls, code };
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @returns {{ readonly CARGO_INCREMENTAL: string | undefined, readonly CARGO_TARGET_DIR: string | undefined, readonly PATH: string | undefined, readonly RUSTC_WRAPPER: string | undefined, readonly SCCACHE_ALLOW_INCREMENTAL: string | undefined, readonly SCCACHE_BASEDIRS: string | undefined, readonly SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS: string | undefined, readonly SCCACHE_DIR: string | undefined }}
    */
    sccacheEnvironmentSnapshot: (environment) => {
      const returnValue = {
        CARGO_INCREMENTAL: environment.CARGO_INCREMENTAL,
        CARGO_TARGET_DIR: environment.CARGO_TARGET_DIR,
        PATH: environment.PATH,
        RUSTC_WRAPPER: environment.RUSTC_WRAPPER,
        SCCACHE_ALLOW_INCREMENTAL: environment.SCCACHE_ALLOW_INCREMENTAL,
        SCCACHE_BASEDIRS: environment.SCCACHE_BASEDIRS,
        SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS:
          environment.SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS,
        SCCACHE_DIR: environment.SCCACHE_DIR,
      };
      return returnValue;
    },
    /** @returns {void} */
    verifyMainCleansMembers: () => {
      const { calls, code } = runCargoWithoutSccache();

      expect(code).toBe(0);
      expect(calls).toHaveLength(2);
      expect({
        args: [calls[0].args, calls[1].args],
        cargoIncremental: calls[1].options.env.CARGO_INCREMENTAL,
        cargoTarget: calls[1].options.env.CARGO_TARGET_DIR,
        stdio: calls[1].options.stdio,
      }).toStrictEqual({
        args: [
          ["clean", "-p", "a", "-p", "b"],
          ["clippy", "--workspace"],
        ],
        cargoIncremental: "0",
        cargoTarget: resolve("/tmp/cache"),
        stdio: "inherit",
      });
    },
    /** @returns {void} */
    verifySccacheEnvironment: () => {
      const environment = sccacheEnvironment({
        basedir: "/work/tree",
        dir: "/tmp/sccache",
        environment: {
          CARGO_INCREMENTAL: "0",
          CARGO_TARGET_DIR: "/tmp/shared",
          PATH: "/bin",
        },
      });

      expect(sccacheEnvironmentSnapshot(environment)).toStrictEqual(
        expectedSccacheEnvironment(),
      );
    },
  },
  moduleExports = {
    sccacheDirectoryCases,
    targetDirectoryCases,
    verifyMainCleansMembers,
    verifySccacheEnvironment,
  };

export default moduleExports;
