// Point Git at the committed hooks in .githooks.
//
// Runs from `pnpm install` (`package.json` `prepare`) and is safe to run again.
//
// `core.hooksPath` is stored in the shared repo config, but a relative path is
// Resolved against each worktree root, so every checkout runs its own
// Committed hooks without writing into the shared .git/hooks directory.
//
// Kept in Node rather than `sh` so `pnpm install` works from PowerShell and
// `cmd.exe`, where `sh` may not be on PATH. Git for Windows runs the hooks
// Themselves with its own bundled shell.
import { chmodSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import nodePath from "node:path";

const { join, resolve } = nodePath,
  repositoryRoot = resolve(import.meta.dirname, ".."),
  { git } = {
    /**
    @param {readonly string[]} arguments_
    @returns {string}
    */
    git: (arguments_) => {
      const output = execFileSync("git", [...arguments_], {
        cwd: repositoryRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      return output;
    },
  },
  HOOK_FILE_MODE = 0o755;

let isGitCheckout = true;
try {
  git(["rev-parse", "--git-dir"]);
} catch {
  // Not a Git checkout (e.g. an exported tarball): nothing to install.
  isGitCheckout = false;
}

if (isGitCheckout) {
  git(["config", "core.hooksPath", ".githooks"]);

  // Git on Windows ignores the executable bit, but Unix refuses to run a hook
  // That is not executable. A copy or export may lose the mode, so restore it.
  // Older checkouts predate .githooks, so only chmod files that are present.
  for (const file of [
    ".githooks/pre-commit",
    ".githooks/post-checkout",
    ".githooks/pre-push",
  ]) {
    const path = join(repositoryRoot, file);
    if (existsSync(path)) {
      chmodSync(path, HOOK_FILE_MODE);
    }
  }
}
