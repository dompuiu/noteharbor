#!/usr/bin/env node
// Run cargo for the Rust gate.
//
// Usage: node scripts/cargo-gate.js <cargo args>...
//
// When sccache is on PATH, the gate sets RUSTC_WRAPPER=sccache and points
// SCCACHE_DIR at the shared cache from `cargo-cache.js`. Each worktree keeps
// its own `./target` and cargo's incremental compilation. Without sccache, the
// gate falls back to the shared CARGO_TARGET_DIR and removes the workspace
// members before every run: cargo keys their artifacts by name and version,
// not by path, so a shared dir would otherwise reuse another worktree's test
// binaries.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  cargoEnv,
  cleanWorkspaceMembers,
  sccacheAvailable,
  sccacheEnv,
} from "./cargo-cache.js";

export function main(
  args,
  { env = process.env, spawn = spawnSync, members, sccache } = {},
) {
  if (args.length === 0) {
    console.error("cargo-gate: pass cargo arguments, e.g. test --workspace.");
    return 2;
  }

  const useSccache =
    sccache === undefined ? sccacheAvailable(env, spawn) : sccache;
  const gate = useSccache ? sccacheEnv(env) : cargoEnv(env);
  if (!useSccache) {
    const cleaned = cleanWorkspaceMembers(gate, { spawn, members });
    if (cleaned !== 0) return cleaned;
  }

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

const entry = process.argv[1] ? realpathSync(process.argv[1]) : "";
if (entry === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
