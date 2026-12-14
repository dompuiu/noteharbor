#!/usr/bin/env node
// Run cargo for the Rust gate with the shared target directory.
//
// Usage: node scripts/cargo-gate.mjs <cargo args>...
//
// CARGO_TARGET_DIR points at the per-user cache from `cargo-cache.mjs`, so
// registry dependencies compile once and every worktree links them. Before
// running, the gate removes the workspace members: cargo keys their artifacts
// by name and version, not by path, so a shared dir would otherwise reuse
// another worktree's test binaries. CARGO_INCREMENTAL is off because an
// incremental cache belongs to one source tree.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  cargoEnv,
  cleanWorkspaceMembers,
  workspaceMembers,
} from "./cargo-cache.mjs";

export function main(
  args,
  { env = process.env, spawn = spawnSync, members } = {},
) {
  if (args.length === 0) {
    console.error("cargo-gate: pass cargo arguments, e.g. test --workspace.");
    return 2;
  }
  const gate = cargoEnv(env);
  const cleaned = cleanWorkspaceMembers(gate, {
    spawn,
    members: members === undefined ? workspaceMembers(gate) : members,
  });
  if (cleaned !== 0) return cleaned;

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
