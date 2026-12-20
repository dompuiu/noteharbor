#!/usr/bin/env node
// Run cargo for the Rust gate.
//
// Usage: node scripts/cargo-gate.js <cargo args>...
//
// When sccache 0.21.0 or newer is on PATH or in the cached binary from
// `pnpm setup:sccache`, the gate sets RUSTC_WRAPPER and points SCCACHE_DIR at
// the shared cache from `cargo-cache.js`. It runs the setup script once when
// neither binary is usable. Each sccache worktree keeps its own `./target` and
// cargo's incremental compilation. Without sccache, the gate falls back to the
// shared CARGO_TARGET_DIR and removes the workspace members before every run:
// cargo keys their artifacts by name and version, not by path, so a shared
// dir would otherwise reuse another worktree's test binaries.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  cachedSccacheAvailable,
  cargoEnv,
  cleanWorkspaceMembers,
  resolveSccacheBinary,
  sccacheAvailable,
  sccacheEnv,
} from "./cargo-cache.js";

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
 * @param {((env: NodeJS.ProcessEnv) => string | null) | null | undefined} install
 * @returns {string | null}
 */
function findSccache(env, spawn, install) {
  if (env.NOTE_HARBOR_SCCACHE_BIN) {
    const configured = resolveSccacheBinary({ env });
    if (cachedSccacheAvailable(env, spawn, configured)) {
      return configured;
    }
  } else {
    if (sccacheAvailable(env, spawn)) {
      return "sccache";
    }
    const cached = resolveSccacheBinary({ env });
    if (cachedSccacheAvailable(env, spawn, cached)) {
      return cached;
    }
  }
  if (!install) {
    return null;
  }
  let installed;
  try {
    installed = install(env);
  } catch (error) {
    console.error(
      `cargo-gate: sccache setup failed: ${/** @type {Error} */ (error).message}`,
    );
    return null;
  }
  if (!installed) {
    return null;
  }
  return sccacheAvailable(env, spawn, installed) ? installed : null;
}

/**
 * @param {string[]} args
 * @param {MainOptions} [options]
 * @returns {number}
 */
export function main(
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

  const command = findSccache(env, spawn, install),
    gate = command ? sccacheEnv(env, { command }) : cargoEnv(env);
  if (!command) {
    const cleaned = cleanWorkspaceMembers(gate, { spawn, members });
    if (cleaned !== 0) {
      return cleaned;
    }
  }

  {
    const result = spawn("cargo", args, {
      stdio: "inherit",
      env: gate,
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
}

if (entry === realpathSync(import.meta.filename)) {
  process.exitCode = main(process.argv.slice(2));
}
