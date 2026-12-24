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
/** @typedef {{ readonly env?: Readonly<NodeJS.ProcessEnv>, readonly spawn?: Spawn, readonly members?: readonly string[], readonly install?: (env: Readonly<NodeJS.ProcessEnv>) => string | undefined }} MainOptions */

const {
    isCachedSccacheAvailable,
    cargoEnvironment,
    cleanWorkspaceMembers,
    resolveSccacheBinary,
    isSccacheAvailable,
    sccacheEnvironment,
    defaultSpawn,
  } = cargoCache,
  SETUP_SCRIPT = fileURLToPath(new URL("setup-sccache.js", import.meta.url)),
  {
    existingSccache,
    findSccache,
    gateEnvironment,
    installSccache,
    main,
    prepareGate,
    runCargo,
    runInstall,
    runMainGate,
    runSetupSccache,
    setExitCode,
    usableSccache,
  } = {
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {Spawn} spawn
    @returns {string | undefined}
    */
    existingSccache: (environment, spawn) => {
      if (
        environment.NOTE_HARBOR_SCCACHE_BIN !== undefined &&
        environment.NOTE_HARBOR_SCCACHE_BIN !== ""
      ) {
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
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {Spawn} spawn
    @param {((environment: Readonly<NodeJS.ProcessEnv>) => string | undefined) | undefined} install
    @returns {string | undefined}
    */
    findSccache: (environment, spawn, install) => {
      const existing = existingSccache(environment, spawn);
      if (existing !== undefined && existing !== "") {
        return existing;
      }
      if (install === undefined) {
        return void 0;
      }
      return installSccache(environment, spawn, install);
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {Spawn} spawn
    @param {((environment: Readonly<NodeJS.ProcessEnv>) => string | undefined) | undefined} install
    @returns {{ command: string | undefined, gate: NodeJS.ProcessEnv }}
    */
    gateEnvironment: (environment, spawn, install) => {
      const command = findSccache(environment, spawn, install);
      let gate = cargoEnvironment(environment);
      if (command !== undefined && command !== "") {
        gate = sccacheEnvironment({ command, environment });
      }
      return { command, gate };
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {Spawn} spawn
    @param {(environment: Readonly<NodeJS.ProcessEnv>) => string | undefined} install
    @returns {string | undefined}
    */
    installSccache: (environment, spawn, install) => {
      const installed = runInstall(environment, install);
      if (installed === undefined || installed === "") {
        return void 0;
      }
      if (isSccacheAvailable(environment, spawn, installed)) {
        return installed;
      }
      return void 0;
    },
    /**
    @param {readonly string[]} arguments_
    @param {MainOptions} [options]
    @returns {number}
    */
    main: (arguments_, options = {}) => {
      if (arguments_.length === 0) {
        console.error(
          "cargo-gate: pass cargo arguments, e.g. test --workspace.",
        );
        return 2;
      }
      const {
        env: environment = process.env,
        spawn = defaultSpawn,
        members,
        install,
      } = options;
      return runMainGate(arguments_, { environment, install, members, spawn });
    },
    /**
    @param {{ readonly command: string | undefined, readonly gate: Readonly<NodeJS.ProcessEnv> }} prepared
    @param {Spawn} spawn
    @param {readonly string[] | undefined} members
    @returns {number}
    */
    prepareGate: ({ command, gate }, spawn, members) => {
      if (command !== undefined && command !== "") {
        return 0;
      }
      return cleanWorkspaceMembers({ environment: gate, members, spawn });
    },
    /**
    @param {readonly string[]} arguments_
    @param {Readonly<NodeJS.ProcessEnv>} gate
    @param {Spawn} spawn
    @returns {number}
    */
    runCargo: (arguments_, gate, spawn) => {
      const result = spawn("cargo", arguments_, {
        env: gate,
        stdio: "inherit",
      });
      if (result.error) {
        console.error(`cargo-gate: ${result.error.message}`);
        return 1;
      }
      if (result.signal !== undefined) {
        console.error(`cargo-gate: cargo was killed by ${result.signal}.`);
        return 1;
      }
      return result.status ?? 1;
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {(environment: Readonly<NodeJS.ProcessEnv>) => string | undefined} install
    @returns {string | undefined}
    */
    runInstall: (environment, install) => {
      try {
        return install(environment);
      } catch (error) {
        let message = String(error);
        if (
          typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ) {
          ({ message } = error);
        }
        console.error(`cargo-gate: sccache setup failed: ${message}`);
        return void 0;
      }
    },
    /**
    @param {readonly string[]} arguments_
    @param {{ readonly environment: Readonly<NodeJS.ProcessEnv>, readonly install: ((environment: Readonly<NodeJS.ProcessEnv>) => string | undefined) | undefined, readonly members: readonly string[] | undefined, readonly spawn: Spawn }} context
    @returns {number}
    */
    runMainGate: (arguments_, { environment, install, members, spawn }) => {
      const installFunction = install ?? runSetupSccache,
        prepared = gateEnvironment(environment, spawn, installFunction),
        cleaned = prepareGate(prepared, spawn, members);
      if (cleaned !== 0) {
        return cleaned;
      }
      return runCargo(arguments_, prepared.gate, spawn);
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @returns {string | undefined}
    */
    runSetupSccache: (environment) => {
      const result = spawnSync(process.execPath, [SETUP_SCRIPT], {
        env: { ...environment },
        stdio: ["ignore", "ignore", "inherit"],
      });
      if (result.error || result.status !== 0) {
        return void 0;
      }
      return resolveSccacheBinary({ env: environment });
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: (code) => {
      process.exitCode = code;
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {Spawn} spawn
    @param {string} binary
    @returns {string | undefined}
    */
    usableSccache: (environment, spawn, binary) => {
      if (isCachedSccacheAvailable(environment, spawn, binary)) {
        return binary;
      }
      return void 0;
    },
  },
  entry = entryPath(process.argv[1]);

if (entry === realpathSync(import.meta.filename)) {
  setExitCode(main(process.argv.slice(2)));
}

export default main;
