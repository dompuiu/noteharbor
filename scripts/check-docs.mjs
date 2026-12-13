// Lint Markdown with the repo's markdownlint configuration.
//
// `pnpm lint:docs` lints every tracked Markdown file. `--staged` lints the
// Markdown blobs in the index, which is what the pre-commit hook checks, so an
// unstaged edit cannot hide a staged problem. `pnpm fix:docs` formats tracked
// files with Prettier and then applies markdownlint's automatic fixes, leaving
// both unstaged; the hook never passes --fix, so a commit cannot rewrite the
// working tree.
// `node scripts/check-docs.mjs <file>...` lints just those files on disk.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const fix = args.includes("--fix");
const explicit = args.filter((arg) => !arg.startsWith("--"));
const stagedMode = args.includes("--staged") && explicit.length === 0;

if (stagedMode && fix) {
  console.error(
    "check-docs: --staged checks the index and cannot apply fixes.",
  );
  process.exit(2);
}

function git(args) {
  return execFileSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  })
    .split("\0")
    .filter(Boolean);
}

function lintTargets() {
  if (explicit.length > 0) {
    return explicit;
  }
  if (stagedMode) {
    return git([
      "diff",
      "--cached",
      "--name-only",
      "--diff-filter=ACMR",
      "-z",
      "--",
      "*.md",
    ]);
  }
  return git(["ls-files", "-z", "--", "*.md"]);
}

function fail(code) {
  console.error(
    "\ncheck-docs: markdownlint failed. Fix the files by hand, or run " +
      "`pnpm fix:docs` for the automatic fixes, then re-stage.",
  );
  process.exit(code);
}

const files = lintTargets();
if (files.length === 0) {
  process.exit(0);
}

const packageDir = join(repoRoot, "node_modules", "markdownlint-cli2");
const cli = join(packageDir, "markdownlint-cli2-bin.mjs");
if (!existsSync(cli)) {
  console.error(
    "check-docs: markdownlint-cli2 is not installed; run pnpm install.",
  );
  process.exit(1);
}

if (stagedMode) {
  const contents = {};
  for (const file of files) {
    // Keys are absolute and POSIX-style so markdownlint-cli2 prints the
    // repo-relative path and resolves each file under the repo root.
    contents[resolve(repoRoot, file).replaceAll("\\", "/")] = execFileSync(
      "git",
      ["show", `:${file}`],
      { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
  }
  const { main } = await import("markdownlint-cli2");
  const code = await main({
    directory: repoRoot,
    optionsDefault: { noProgress: true },
    nonFileContents: contents,
    logMessage: console.log,
    logError: console.error,
  });
  if (code !== 0) {
    fail(code);
  }
  process.exit(0);
}

const missing = files.filter((file) => !existsSync(resolve(repoRoot, file)));
if (missing.length > 0) {
  console.error(`check-docs: file not found: ${missing.join(", ")}`);
  process.exit(1);
}

if (fix) {
  const prettier = join(
    repoRoot,
    "node_modules",
    "prettier",
    "bin",
    "prettier.cjs",
  );
  if (!existsSync(prettier)) {
    console.error("check-docs: prettier is not installed; run pnpm install.");
    process.exit(1);
  }
  execFileSync(process.execPath, [prettier, "--write", ...files], {
    cwd: repoRoot,
    stdio: "inherit",
  });
}

const cliArgs = fix ? ["--fix", ...files] : files;
try {
  execFileSync(process.execPath, [cli, ...cliArgs], {
    cwd: repoRoot,
    stdio: "inherit",
  });
} catch (error) {
  if (fix) {
    process.exit(error.status ?? 1);
  }
  fail(error.status ?? 1);
}
