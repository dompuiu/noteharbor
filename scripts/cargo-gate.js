// Run cargo for the Rust gate.
//
// Usage: node scripts/cargo-gate.js <cargo args>...
//
// When sccache 0.21.0 or newer is on PATH or in the cached binary from
// `pnpm setup:sccache`, the gate sets RUSTC_WRAPPER and points SCCACHE_DIR at
// The shared cache from `cargo-cache.js`. It runs the setup script once when
// Neither binary is usable. Each sccache worktree keeps its own `./target` and
// Cargo's incremental compilation. Without sccache, the gate falls back to the
// Shared CARGO_TARGET_DIR and removes the workspace members before every run:
// Cargo keys their artifacts by name and version, not by path, so a shared
// Dir would otherwise reuse another worktree's test binaries.
import cargoCache from "./cargo-cache.js";
import entryPath from "./entry.js";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { spawnSync } from "node:child_process";

/** @typedef {import("./cargo-cache.js").Spawn} Spawn */
/** @typedef {{   env?: NodeJS.ProcessEnv,   spawn?: Spawn,   members?: string[],   install?: (env: NodeJS.ProcessEnv) => string | undefined, }} MainOptions */

const functions = {
    /**
    @param {NodeJS.ProcessEnv} environment
    @param {Spawn} spawn
    @returns {string | undefined}
    */
    existingSccache: function existingSccache(environment, spawn) {
      if (environment.NOTE_HARBOR_SCCACHE_BIN) {
        return usableSccache(
          environment,
          spawn,
          resolveSccacheBinary({ env: environment }),
        );
      }
      if (isSccacheAvailable(environment, spawn)) {
        return "sccache";
      }
      return usableSccache(
        environment,
        spawn,
        resolveSccacheBinary({ env: environment }),
      );
    },
    /**
    @param {NodeJS.ProcessEnv} environment
    @param {Spawn} spawn
    @param {((environment: NodeJS.ProcessEnv) => string | undefined) | undefined} install
    @returns {string | undefined}
    */
    findSccache: function findSccache(environment, spawn, install) {
      const existing = existingSccache(environment, spawn);
      if (existing) {
        return existing;
      }
      if (!install) {
        return;
      }
      return installSccache(environment, spawn, install);
    },
    /**
    @param {NodeJS.ProcessEnv} environment
    @param {Spawn} spawn
    @param {((environment: NodeJS.ProcessEnv) => string | undefined) | undefined} install
    @returns {{ command: string | undefined, gate: NodeJS.ProcessEnv }}
    */
    gateEnvironment: function gateEnvironment(environment, spawn, install) {
      const command = findSccache(environment, spawn, install);
      let gate = cargoEnvironment(environment);
      if (command) {
        gate = sccacheEnvironment({ command, environment });
      }
      return { command, gate };
    },
    /**
    @param {NodeJS.ProcessEnv} environment
    @param {Spawn} spawn
    @param {(environment: NodeJS.ProcessEnv) => string | undefined} install
    @returns {string | undefined}
    */
    installSccache: function installSccache(environment, spawn, install) {
      const installed = runInstall(environment, install);
      if (!installed) {
        return;
      }
      if (isSccacheAvailable(environment, spawn, installed)) {
        return installed;
      }
      return;
    },
    /**
    @param {string[]} arguments_
    @param {MainOptions} [options]
    @returns {number}
    */
    main: function main(
      arguments_,
      {
        env: environment = process.env,
        spawn = defaultSpawn,
        members,
        install,
      } = {},
    ) {
      let installFunction = install;
      if (installFunction === undefined) {
        installFunction = runSetupSccache;
      }
      if (arguments_.length === 0) {
        console.error(
          "cargo-gate: pass cargo arguments, e.g. test --workspace.",
        );
        return 2;
      }
      const prepared = gateEnvironment(environment, spawn, installFunction),
        cleaned = prepareGate(prepared, spawn, members);
      if (cleaned !== 0) {
        return cleaned;
      }
      return runCargo(arguments_, prepared.gate, spawn);
    },
    /**
    @param {{ command: string | undefined, gate: NodeJS.ProcessEnv }} prepared
    @param {Spawn} spawn
    @param {string[] | undefined} members
    @returns {number}
    */
    prepareGate: function prepareGate({ command, gate }, spawn, members) {
      if (command) {
        return 0;
      }
      return cleanWorkspaceMembers({ environment: gate, members, spawn });
    },
    /**
    @param {string[]} arguments_
    @param {NodeJS.ProcessEnv} gate
    @param {Spawn} spawn
    @returns {number}
    */
    runCargo: function runCargo(arguments_, gate, spawn) {
      const result = spawn("cargo", arguments_, {
        env: gate,
        stdio: "inherit",
      });
      if (result.error) {
        console.error(`cargo-gate: ${result.error.message}`);
        return 1;
      }
      if (result.signal) {
        console.error(`cargo-gate: cargo was killed by ${result.signal}.`);
        return 1;
      }
      return result.status ?? 1;
    },
    /**
    @param {NodeJS.ProcessEnv} environment
    @param {(environment: NodeJS.ProcessEnv) => string | undefined} install
    @returns {string | undefined}
    */
    runInstall: function runInstall(environment, install) {
      try {
        return install(environment);
      } catch (error) {
        console.error(
          `cargo-gate: sccache setup failed: ${/** @type {Error} */ (error).message}`,
        );
        return;
      }
    },
    /**
    @param {NodeJS.ProcessEnv} environment
    @returns {string | undefined}
    */
    runSetupSccache: function runSetupSccache(environment) {
      const result = spawnSync(process.execPath, [SETUP_SCRIPT], {
        env: environment,
        stdio: ["ignore", "ignore", "inherit"],
      });
      if (result.error || result.status !== 0) {
        return;
      }
      return resolveSccacheBinary({ env: environment });
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: function setExitCode(code) {
      process.exitCode = code;
    },
    /**
    @param {NodeJS.ProcessEnv} environment
    @param {Spawn} spawn
    @param {string} binary
    @returns {string | undefined}
    */
    usableSccache: function usableSccache(environment, spawn, binary) {
      if (isCachedSccacheAvailable(environment, spawn, binary)) {
        return binary;
      }
      return;
    },
  },
  {
    existingSccache,
    findSccache,
    gateEnvironment,
    installSccache,
    main,
    prepareGate,
    runCargo,
    runInstall,
    runSetupSccache,
    setExitCode,
    usableSccache,
  } = functions,
  {
    isCachedSccacheAvailable,
    cargoEnvironment,
    cleanWorkspaceMembers,
    resolveSccacheBinary,
    isSccacheAvailable,
    sccacheEnvironment,
  } = cargoCache,
  SETUP_SCRIPT = fileURLToPath(new URL("setup-sccache.js", import.meta.url)),
  entry = entryPath(process.argv[1]),
  defaultSpawn = /** @type {Spawn} */ (spawnSync);

if (entry === realpathSync(import.meta.filename)) {
  setExitCode(main(process.argv.slice(2)));
}

export default main;
