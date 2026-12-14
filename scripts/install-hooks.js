// Point Git at the committed hooks in .githooks.
//
// Runs from `pnpm install` (package.json `prepare`) and is safe to run again.
//
// core.hooksPath is stored in the shared repo config, but a relative path is
// resolved against each worktree root, so every checkout runs its own
// committed hooks without writing into the shared .git/hooks directory.
//
// Kept in Node rather than `sh` so `pnpm install` works from PowerShell and
// cmd.exe, where `sh` may not be on PATH. Git for Windows runs the hooks
// themselves with its own bundled shell.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function git(args) {
  return execFileSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

try {
  git(["rev-parse", "--git-dir"]);
} catch {
  // Not a Git checkout (e.g. an exported tarball): nothing to install.
  process.exit(0);
}

git(["config", "core.hooksPath", ".githooks"]);

// Git on Windows ignores the executable bit, but Unix refuses to run a hook
// that is not executable. A copy or export may lose the mode, so restore it.
// Older checkouts predate .githooks, so only chmod files that are present.
for (const file of [
  ".githooks/pre-commit",
  ".githooks/post-checkout",
  ".githooks/pre-push",
]) {
  const path = join(repoRoot, file);
  if (existsSync(path)) {
    chmodSync(path, 0o755);
  }
}
