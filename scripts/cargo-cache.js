// Resolve the cache directories the Rust gate shares across worktrees.
//
// `pnpm lint:editor:rust` and `pnpm test:editor:rust` run cargo through
// `scripts/cargo-gate.js`. When sccache is on PATH or in the cached binary
// From `pnpm setup:sccache`, the gate wraps rustc with it, sets SCCACHE_DIR
// Here, and leaves each worktree on its own `./target` with incremental
// Compilation enabled. Without a usable sccache, it falls back to the shared
// CARGO_TARGET_DIR here and removes the workspace members before every run:
// Cargo keys a path package's artifacts by name and version, not by path, so
// Their artifacts must never come from another worktree. Plain `cargo run`,
// `tauri dev`, and rust-analyzer keep the worktree's own `./target`.
//
// `node scripts/cargo-cache.js --print` prints the target directory and
// `--print-sccache` prints the sccache directory so each can be deleted by
// Hand. NOTE_HARBOR_CARGO_TARGET, NOTE_HARBOR_SCCACHE_DIR, and
// NOTE_HARBOR_SCCACHE_BIN override a pre-set CARGO_TARGET_DIR and SCCACHE_DIR,
// The cached sccache binary path, and the platform defaults; README documents
// The defaults.
import cachePaths from "./cargo-cache-paths.js";
import cacheTools from "./cargo-cache-tools.js";
import entryPath from "./entry.js";
import { realpathSync } from "node:fs";

/** @typedef {import("./cargo-cache-paths.js").CacheOptions} CacheOptions */
/** @typedef {import("./cargo-cache-paths.js").CacheSpec} CacheSpec */
/** @typedef {import("./cargo-cache-tools.js").SpawnStdio} SpawnStdio */
/** @typedef {import("./cargo-cache-tools.js").SpawnOptions} SpawnOptions */
/** @typedef {import("./cargo-cache-tools.js").SpawnResult} SpawnResult */
/** @typedef {import("./cargo-cache-tools.js").Spawn} Spawn */
/** @typedef {import("./cargo-cache-tools.js").SpawnCall} SpawnCall */

const {
    cargoEnvironment,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    sccacheBinaryName,
    sccacheEnvironment,
  } = cachePaths,
  {
    cleanWorkspaceMembers,
    defaultSpawn,
    isCachedSccacheAvailable,
    isSccacheAvailable,
    setExitCode,
    workspaceMembers,
  } = cacheTools,
  entry = entryPath(process.argv[1]),
  moduleExports = {
    cargoEnvironment,
    cleanWorkspaceMembers,
    defaultSpawn,
    isCachedSccacheAvailable,
    isSccacheAvailable,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    sccacheBinaryName,
    sccacheEnvironment,
    workspaceMembers,
  };

if (entry === realpathSync(import.meta.filename)) {
  const arguments_ = process.argv.slice(2);
  if (arguments_.length === 1 && arguments_[0] === "--print") {
    console.log(resolveTargetDirectory());
  } else if (arguments_.length === 1 && arguments_[0] === "--print-sccache") {
    console.log(resolveSccacheDirectory());
  } else {
    console.error("cargo-cache: pass --print or --print-sccache.");
    setExitCode(2);
  }
}

export default moduleExports;
