#!/usr/bin/env node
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
import {
  cachedSccacheAvailable,
  cargoEnv,
  cleanWorkspaceMembers,
  resolveSccacheBinary,
  sccacheAvailable,
  sccacheEnv,
} from "./cargo-cache.js";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { spawnSync } from "node:child_process";

/**
 * @typedef {import("./cargo-cache.js").Spawn} Spawn
 * @typedef {{
 *   env?: NodeJS.ProcessEnv,
 *   spawn?: Spawn,
 *   members?: string[] | null,
 *   install?: ((env: NodeJS.ProcessEnv) => string | null) | null,
 * }} MainOptions
 */

const SETUP_SCRIPT = fileURLToPath(
    new URL("setup-sccache.js", import.meta.url),
  ),
  entry = process.argv[1] ? realpathSync(process.argv[1]) : "",
  defaultSpawn = /** @type {Spawn} */ (spawnSync);

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {string | null}
 */
function runSetupSccache(env) {
  const result = spawnSync(process.execPath, [SETUP_SCRIPT], {
    env,
    stdio: ["ignore", "ignore", "inherit"],
  });
  if (result.error || result.status !== 0) {
    return null;
  }
  return resolveSccacheBinary({ env });
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {Spawn} spawn
 * @returns {string | null}
 */
function existingSccache(env, spawn) {
  if (env.NOTE_HARBOR_SCCACHE_BIN) {
    const configured = resolveSccacheBinary({ env });
    return cachedSccacheAvailable(env, spawn, configured) ? configured : null;
  }
  if (sccacheAvailable(env, spawn)) {
    return "sccache";
  }
  const cached = resolveSccacheBinary({ env });
  return cachedSccacheAvailable(env, spawn, cached) ? cached : null;
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {(env: NodeJS.ProcessEnv) => string | null} install
 * @returns {string | null}
 */
function runInstall(env, install) {
  try {
    return install(env);
  } catch (error) {
    console.error(
      `cargo-gate: sccache setup failed: ${/** @type {Error} */ (error).message}`,
    );
    return null;
  }
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {Spawn} spawn
 * @param {(env: NodeJS.ProcessEnv) => string | null} install
 * @returns {string | null}
 */
function installSccache(env, spawn, install) {
  const installed = runInstall(env, install);
  if (!installed) {
    return null;
  }
  return sccacheAvailable(env, spawn, installed) ? installed : null;
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {Spawn} spawn
 * @param {((env: NodeJS.ProcessEnv) => string | null) | null | undefined} install
 * @returns {string | null}
 */
function findSccache(env, spawn, install) {
  const existing = existingSccache(env, spawn);
  if (existing) {
    return existing;
  }
  if (!install) {
    return null;
  }
  return installSccache(env, spawn, install);
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {Spawn} spawn
 * @param {((env: NodeJS.ProcessEnv) => string | null) | null | undefined} install
 * @returns {{ command: string | null, gate: NodeJS.ProcessEnv }}
 */
function gateEnv(env, spawn, install) {
  const command = findSccache(env, spawn, install),
    gate = command ? sccacheEnv(env, { command }) : cargoEnv(env);
  return { command, gate };
}

/**
 * @param {{ command: string | null, gate: NodeJS.ProcessEnv }} prepared
 * @param {Spawn} spawn
 * @param {string[] | null | undefined} members
 * @returns {number}
 */
function prepareGate({ command, gate }, spawn, members) {
  if (command) {
    return 0;
  }
  return cleanWorkspaceMembers(gate, { members, spawn });
}

/**
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} gate
 * @param {Spawn} spawn
 * @returns {number}
 */
function runCargo(args, gate, spawn) {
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
}

/**
 * @param {string[]} args
 * @param {MainOptions} [options]
 * @returns {number}
 */
function main(
  args,
  {
    env = process.env,
    spawn = defaultSpawn,
    members,
    install = runSetupSccache,
  } = {},
) {
  if (args.length === 0) {
    console.error("cargo-gate: pass cargo arguments, e.g. test --workspace.");
    return 2;
  }
  const prepared = gateEnv(env, spawn, install),
    cleaned = prepareGate(prepared, spawn, members);
  if (cleaned !== 0) {
    return cleaned;
  }
  return runCargo(args, prepared.gate, spawn);
}

if (entry === realpathSync(import.meta.filename)) {
  process.exitCode = main(process.argv.slice(2));
}

export { main };
