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

/**
 * @typedef {import("./cargo-cache.js").Spawn} Spawn
 * @typedef {{   env?: NodeJS.ProcessEnv,   spawn?: Spawn,   members?: string[],   install?: (env: NodeJS.ProcessEnv) => string | undefined, }} MainOptions
 */

const functions = {
    /**
     * @param {NodeJS.ProcessEnv} env
     * @param {Spawn} spawn
     * @returns {string | undefined}
     */
    existingSccache: function existingSccache(env, spawn) {
      if (env.NOTE_HARBOR_SCCACHE_BIN) {
        return usableSccache(env, spawn, resolveSccacheBinary({ env }));
      }
      if (sccacheAvailable(env, spawn)) {
        return "sccache";
      }
      return usableSccache(env, spawn, resolveSccacheBinary({ env }));
    },
    /**
     * @param {NodeJS.ProcessEnv} env
     * @param {Spawn} spawn
     * @param {((env: NodeJS.ProcessEnv) => string | undefined) | undefined} install
     * @returns {string | undefined}
     */
    findSccache: function findSccache(env, spawn, install) {
      const existing = existingSccache(env, spawn);
      if (existing) {
        return existing;
      }
      if (!install) {
        return undefined;
      }
      return installSccache(env, spawn, install);
    },
    /**
     * @param {NodeJS.ProcessEnv} env
     * @param {Spawn} spawn
     * @param {((env: NodeJS.ProcessEnv) => string | undefined) | undefined} install
     * @returns {{ command: string | undefined, gate: NodeJS.ProcessEnv }}
     */
    gateEnv: function gateEnv(env, spawn, install) {
      const command = findSccache(env, spawn, install);
      let gate = cargoEnv(env);
      if (command) {
        gate = sccacheEnv(env, { command });
      }
      return { command, gate };
    },
    /**
     * @param {NodeJS.ProcessEnv} env
     * @param {Spawn} spawn
     * @param {(env: NodeJS.ProcessEnv) => string | undefined} install
     * @returns {string | undefined}
     */
    installSccache: function installSccache(env, spawn, install) {
      const installed = runInstall(env, install);
      if (!installed) {
        return undefined;
      }
      if (sccacheAvailable(env, spawn, installed)) {
        return installed;
      }
      return undefined;
    },
    /**
     * @param {string[]} args
     * @param {MainOptions} [options]
     * @returns {number}
     */
    main: function main(
      args,
      { env = process.env, spawn = defaultSpawn, members, install } = {},
    ) {
      let installFn = install;
      if (installFn === undefined) {
        installFn = runSetupSccache;
      }
      if (args.length === 0) {
        console.error(
          "cargo-gate: pass cargo arguments, e.g. test --workspace.",
        );
        return 2;
      }
      const prepared = gateEnv(env, spawn, installFn),
        cleaned = prepareGate(prepared, spawn, members);
      if (cleaned !== 0) {
        return cleaned;
      }
      return runCargo(args, prepared.gate, spawn);
    },
    /**
     * @param {{ command: string | undefined, gate: NodeJS.ProcessEnv }} prepared
     * @param {Spawn} spawn
     * @param {string[] | undefined} members
     * @returns {number}
     */
    prepareGate: function prepareGate({ command, gate }, spawn, members) {
      if (command) {
        return 0;
      }
      return cleanWorkspaceMembers(gate, { members, spawn });
    },
    /**
     * @param {string[]} args
     * @param {NodeJS.ProcessEnv} gate
     * @param {Spawn} spawn
     * @returns {number}
     */
    runCargo: function runCargo(args, gate, spawn) {
      const result = spawn("cargo", args, {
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
     * @param {NodeJS.ProcessEnv} env
     * @param {(env: NodeJS.ProcessEnv) => string | undefined} install
     * @returns {string | undefined}
     */
    runInstall: function runInstall(env, install) {
      try {
        return install(env);
      } catch (error) {
        console.error(
          `cargo-gate: sccache setup failed: ${/** @type {Error} */ (error).message}`,
        );
        return undefined;
      }
    },
    /**
     * @param {NodeJS.ProcessEnv} env
     * @returns {string | undefined}
     */
    runSetupSccache: function runSetupSccache(env) {
      const result = spawnSync(process.execPath, [SETUP_SCRIPT], {
        env,
        stdio: ["ignore", "ignore", "inherit"],
      });
      if (result.error || result.status !== 0) {
        return undefined;
      }
      return resolveSccacheBinary({ env });
    },
    /**
     * @param {number} code
     * @returns {void}
     */
    setExitCode: function setExitCode(code) {
      process.exitCode = code;
    },
    /**
     * @param {NodeJS.ProcessEnv} env
     * @param {Spawn} spawn
     * @param {string} binary
     * @returns {string | undefined}
     */
    usableSccache: function usableSccache(env, spawn, binary) {
      if (cachedSccacheAvailable(env, spawn, binary)) {
        return binary;
      }
      return undefined;
    },
  },
  {
    existingSccache,
    findSccache,
    gateEnv,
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
    cachedSccacheAvailable,
    cargoEnv,
    cleanWorkspaceMembers,
    resolveSccacheBinary,
    sccacheAvailable,
    sccacheEnv,
  } = cargoCache,
  SETUP_SCRIPT = fileURLToPath(new URL("setup-sccache.js", import.meta.url)),
  entry = entryPath(process.argv[1]),
  defaultSpawn = /** @type {Spawn} */ (spawnSync);

if (entry === realpathSync(import.meta.filename)) {
  setExitCode(main(process.argv.slice(2)));
}

export default main;
