// Resolve the target directory the Rust gate shares across worktrees.
//
// `pnpm lint:editor:rust` and `pnpm test:editor:rust` run cargo through
// `scripts/cargo-gate.js`, which points CARGO_TARGET_DIR here so every
// worktree reuses the compiled registry dependencies. Cargo keys a path
// package's artifacts by name and version, not by path, so the gate also
// removes the workspace members before every run: their artifacts must never
// come from another worktree. Plain `cargo run`, `tauri dev`, and
// rust-analyzer keep the worktree's own `./target`.
//
// `node scripts/cargo-cache.js --print` prints the directory so it can be
// deleted by hand. NOTE_HARBOR_CARGO_TARGET overrides it; README documents the
// platform defaults.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function resolveTargetDir({
  env = process.env,
  platform = process.platform,
  home = homedir(),
} = {}) {
  if (env.NOTE_HARBOR_CARGO_TARGET) {
    return resolve(env.NOTE_HARBOR_CARGO_TARGET);
  }
  if (env.CARGO_TARGET_DIR) {
    return resolve(env.CARGO_TARGET_DIR);
  }
  if (platform === "win32") {
    const localAppData = env.LOCALAPPDATA || join(home, "AppData", "Local");
    return join(localAppData, "noteharbor", "cargo-target");
  }
  const cacheHome = env.XDG_CACHE_HOME || join(home, ".cache");
  return join(cacheHome, "noteharbor", "cargo-target");
}

export function cargoEnv(env = process.env, dir = resolveTargetDir({ env })) {
  return { ...env, CARGO_TARGET_DIR: dir, CARGO_INCREMENTAL: "0" };
}

export function workspaceMembers(env = process.env, spawn = spawnSync) {
  const result = spawn(
    "cargo",
    ["metadata", "--no-deps", "--format-version", "1"],
    { encoding: "utf8", env, stdio: ["ignore", "pipe", "ignore"] },
  );
  if (result.error || result.status !== 0) return null;
  return JSON.parse(result.stdout).packages.map((pkg) => pkg.name);
}

// `cargo clean -p` waits on cargo's build lock, so a parallel gate cannot
// delete artifacts from under a running build.
export function cleanWorkspaceMembers(
  env = process.env,
  { spawn = spawnSync, members = workspaceMembers(env, spawn) } = {},
) {
  if (!members?.length) return 0;
  const args = ["clean", ...members.flatMap((name) => ["-p", name])];
  const result = spawn("cargo", args, {
    stdio: ["ignore", "ignore", "inherit"],
    env,
  });
  if (result.error) {
    console.error(`cargo-cache: ${result.error.message}`);
    return 1;
  }
  return result.status ?? 1;
}

const entry = process.argv[1] ? realpathSync(process.argv[1]) : "";
if (entry === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || args[0] !== "--print") {
    console.error("cargo-cache: pass --print.");
    process.exitCode = 2;
  } else {
    console.log(resolveTargetDir());
  }
}
