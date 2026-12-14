// Check Markdown formatting with Prettier and lint it with the repo's
// markdownlint configuration.
//
// `pnpm lint:docs` checks every tracked Markdown file. `--staged` checks the
// Markdown blobs in the index, which is what the pre-commit hook checks, so an
// unstaged edit cannot hide a staged problem. `pnpm fix:docs` formats tracked
// files with Prettier and then applies markdownlint's automatic fixes, leaving
// both unstaged; the hook never passes --fix, so a commit cannot rewrite the
// working tree.
// `node scripts/check-docs.mjs <file>...` checks just those files on disk.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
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

function failFormatting(files) {
  console.error("check-docs: Prettier formatting failed for:");
  for (const file of files) {
    console.error(`  ${file}`);
  }
  console.error(
    "\nFix the files by hand, or run `pnpm fix:docs` for tracked files, " +
      "then re-stage.",
  );
  process.exit(1);
}

const files = lintTargets();
if (files.length === 0) {
  process.exit(0);
}

if (explicit.length > 0) {
  const missing = files.filter((file) => !existsSync(resolve(repoRoot, file)));
  if (missing.length > 0) {
    console.error(`check-docs: file not found: ${missing.join(", ")}`);
    process.exit(1);
  }
}

const prettierBin = join(
  repoRoot,
  "node_modules",
  "prettier",
  "bin",
  "prettier.cjs",
);
if (!existsSync(prettierBin)) {
  console.error("check-docs: prettier is not installed; run pnpm install.");
  process.exit(1);
}

if (fix) {
  execFileSync(process.execPath, [prettierBin, "--write", ...files], {
    cwd: repoRoot,
    stdio: "inherit",
  });
}

const stagedBlobs = new Map();
if (stagedMode) {
  for (const file of files) {
    stagedBlobs.set(
      file,
      execFileSync("git", ["show", `:${file}`], {
        cwd: repoRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }),
    );
  }
}

if (!fix) {
  const prettier = await import("prettier");
  const ignoreFile = join(repoRoot, ".prettierignore");
  const ignorePath = existsSync(ignoreFile) ? ignoreFile : undefined;
  const misformatted = [];
  for (const file of files) {
    const path = resolve(repoRoot, file);
    const info = await prettier.getFileInfo(path, { ignorePath });
    if (info.ignored || !info.inferredParser) {
      continue;
    }
    const source = stagedMode
      ? stagedBlobs.get(file)
      : readFileSync(path, "utf8");
    const config = await prettier.resolveConfig(path);
    const isFormatted = await prettier.check(source, {
      ...config,
      filepath: path,
    });
    if (!isFormatted) {
      misformatted.push(file);
    }
  }
  if (misformatted.length > 0) {
    failFormatting(misformatted);
  }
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
  for (const [file, source] of stagedBlobs) {
    // Keys are absolute and POSIX-style so markdownlint-cli2 prints the
    // repo-relative path and resolves each file under the repo root.
    contents[resolve(repoRoot, file).replaceAll("\\", "/")] = source;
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
