// Shared case bodies for the cargo-gate sccache test suite.
import cargoCacheSupport from "./cargo-cache-support.js";
import { expect } from "vitest";
import main from "../cargo-gate.js";
import nodePath from "node:path";

/** @typedef {import("../cargo-cache.js").SpawnCall} SpawnCall */

const { resolve } = nodePath,
  {
    CACHE_ENV,
    assertSccacheCargoCall,
    commandSpawn,
    fakeMissingSccache,
    fakeSpawn,
    noInstall,
  } = cargoCacheSupport,
  INSTALL_ENV = {
    ...CACHE_ENV,
    NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache",
  },
  {
    formatCalls,
    runInstallingCase,
    runInstalledCase,
    runTooOldCase,
    verifyFallsBackOnSetupFailure,
    verifyFallsBackOnTooOld,
    verifyInstallsSccache,
    verifyNoCleanWithSccache,
    verifySccacheBinOverride,
    verifySccacheSkipClean,
    verifySkipsCleanFailure,
  } = {
    /**
    @param {readonly SpawnCall[]} calls
    @returns {Array<readonly string[]>}
    */
    formatCalls: (calls) => {
      const returnValue = calls.map(({ args, command }) => [command, ...args]);
      return returnValue;
    },
    /** @returns {{ readonly calls: readonly SpawnCall[], readonly code: number }} */
    runInstalledCase: () => {
      const calls = /** @type {SpawnCall[]} */ ([]),
        environment = INSTALL_ENV,
        spawn = commandSpawn(calls, {
          "/tmp/installed-sccache": { status: 0, stdout: "sccache 0.21.0\n" },
          sccache: { status: 0, stdout: "sccache 0.21.0\n" },
        }),
        code = main(["test"], {
          env: environment,
          install: () => "/tmp/installed-sccache",
          members: ["a"],
          spawn,
        });
      return { calls, code };
    },
    /** @returns {{ readonly calls: readonly SpawnCall[], readonly code: number, readonly environment: Readonly<NodeJS.ProcessEnv>, readonly installed: readonly Readonly<NodeJS.ProcessEnv>[] }} */
    runInstallingCase: () => {
      const calls = /** @type {SpawnCall[]} */ ([]),
        environment = INSTALL_ENV,
        spawn = commandSpawn(calls, {
          "/tmp/installed-sccache": { status: 0, stdout: "sccache 0.21.0\n" },
        }),
        installed = /** @type {Readonly<NodeJS.ProcessEnv>[]} */ ([]),
        code = main(["test"], {
          env: environment,
          install: (installEnvironment) => {
            installed.push(installEnvironment);
            return "/tmp/installed-sccache";
          },
          members: ["a"],
          spawn,
        });
      return { calls, code, environment, installed };
    },
    /** @returns {{ readonly calls: readonly SpawnCall[], readonly code: number }} */
    runTooOldCase: () => {
      const calls = /** @type {SpawnCall[]} */ ([]),
        spawn = commandSpawn(calls, {
          sccache: { status: 0, stdout: "sccache 0.9.1\n" },
        }),
        code = main(["test"], {
          env: {
            LOCALAPPDATA: "/tmp/noteharbor-test-no-sccache",
            NOTE_HARBOR_CARGO_TARGET: "/tmp/cache",
            XDG_CACHE_HOME: "/tmp/noteharbor-test-no-sccache",
          },
          install: noInstall,
          members: ["a"],
          spawn,
        });
      return { calls, code };
    },
    /** @returns {void} */
    verifyFallsBackOnSetupFailure: () => {
      const { calls, spawn } = fakeMissingSccache(),
        code = main(["test"], {
          env: CACHE_ENV,
          install: noInstall,
          members: ["a"],
          spawn,
        });

      expect(code).toBe(0);
      expect(formatCalls(calls)).toStrictEqual([
        ["cargo", "clean", "-p", "a"],
        ["cargo", "test"],
      ]);
      expect(calls[1].options.env.CARGO_TARGET_DIR).toBe(resolve("/tmp/cache"));
      expect(calls[1].options.env.CARGO_INCREMENTAL).toBe("0");
    },
    /** @returns {void} */
    verifyFallsBackOnTooOld: () => {
      const { calls, code } = runTooOldCase();

      expect(code).toBe(0);
      expect(formatCalls(calls)).toStrictEqual([
        ["sccache", "--version"],
        ["cargo", "clean", "-p", "a"],
        ["cargo", "test"],
      ]);
    },
    /** @returns {void} */
    verifyInstallsSccache: () => {
      const { calls, code, environment, installed } = runInstallingCase();

      expect(code).toBe(0);
      expect(installed[0]).toBe(environment);
      expect(formatCalls(calls)).toStrictEqual([
        ["/tmp/installed-sccache", "--version"],
        ["cargo", "test"],
      ]);
      expect(calls[1].options.env.RUSTC_WRAPPER).toBe("/tmp/installed-sccache");
      expect(calls[1].options.env.SCCACHE_DIR).toBe(resolve("/tmp/sccache"));
    },
    /** @returns {void} */
    verifyNoCleanWithSccache: () => {
      const { calls, spawn } = fakeSpawn(),
        code = main(["clippy", "--workspace"], {
          env: {
            CARGO_INCREMENTAL: "0",
            CARGO_TARGET_DIR: "/tmp/shared",
            NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache",
          },
          members: ["a", "b"],
          spawn,
        });

      expect(code).toBe(0);
      expect(calls).toHaveLength(2);

      assertSccacheCargoCall(calls[1]);
    },
    /** @returns {void} */
    verifySccacheBinOverride: () => {
      const { calls, code } = runInstalledCase();

      expect(code).toBe(0);
      expect(formatCalls(calls)).toStrictEqual([
        ["/tmp/installed-sccache", "--version"],
        ["cargo", "test"],
      ]);
      expect(calls[1].options.env.RUSTC_WRAPPER).toBe("/tmp/installed-sccache");
    },
    /** @returns {void} */
    verifySccacheSkipClean: () => {
      const { calls, spawn } = fakeSpawn(),
        code = main(["test"], {
          env: { NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache" },
          members: ["a"],
          spawn,
        });

      expect(code).toBe(0);
      expect(formatCalls(calls)).toStrictEqual([
        ["sccache", "--version"],
        ["cargo", "test"],
      ]);
    },
    /** @returns {void} */
    verifySkipsCleanFailure: () => {
      const { calls, spawn } = fakeMissingSccache({ status: 1 }),
        code = main(["test"], {
          env: CACHE_ENV,
          install: noInstall,
          members: ["a"],
          spawn,
        });

      expect(code).toBe(1);
      expect(calls).toHaveLength(1);
      expect(calls[0].args).toStrictEqual(["clean", "-p", "a"]);
    },
  },
  moduleExports = {
    verifyFallsBackOnSetupFailure,
    verifyFallsBackOnTooOld,
    verifyInstallsSccache,
    verifyNoCleanWithSccache,
    verifySccacheBinOverride,
    verifySccacheSkipClean,
    verifySkipsCleanFailure,
  };

export default moduleExports;
