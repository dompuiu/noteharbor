// Format the staged files Oxfmt supports and re-stage them, so the commit
// carries the formatted bytes and the gates that follow read the final content.
//
// `pnpm format:staged` reads the index. `node scripts/format-staged.js
// <file>...` formats those paths on disk for hand-running and leaves the index
// alone.
//
// `pnpm format:staged -- --check-staged` only answers whether any staged file
// is an Oxfmt target, so the commit hook can decide whether to run this script
// at all. It prints nothing, exits 0 when a file matches, 1 when none does, and
// 2 when the check cannot run.
//
// Staged mode refuses a file that also has unstaged changes. Formatting reads
// the working copy, including the unstaged edit, and `git add` would then
// swallow that edit into the commit. Stage the whole file or stash the edit
// first.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isOxfmtSupported, readOxfmtConfig } from "./oxfmt-config.js";

const CHECK_STAGED = "--check-staged";
const args = process.argv.slice(2);

let oxfmt;
try {
  oxfmt = await import("oxfmt");
} catch {
  console.error("format-staged: oxfmt is not installed; run pnpm install.");
  process.exit(args.includes(CHECK_STAGED) ? 2 : 1);
}

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function git(root, args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  })
    .split("\0")
    .filter(Boolean);
}

function repoPath(root, input) {
  const path = resolve(input);
  const rel = relative(root, path);
  if (
    rel === "" ||
    rel === ".." ||
    rel.startsWith(`..${sep}`) ||
    isAbsolute(rel)
  ) {
    throw new Error(`${input} is outside ${root}`);
  }
  return rel.split(sep).join("/");
}

async function oxfmtTargets(root, files, { requireFiles = false } = {}) {
  const { options, isIgnored } = readOxfmtConfig(root);
  const targets = [];
  const skipped = [];
  for (const file of new Set(files)) {
    const path = resolve(root, file);
    const stats = statSync(path, { throwIfNoEntry: false });
    if (!stats?.isFile()) {
      if (requireFiles) {
        throw new Error(`${file} is not a file`);
      }
      continue;
    }
    if (isOxfmtSupported(file) && !isIgnored(file)) {
      targets.push(file);
    } else {
      skipped.push(file);
    }
  }
  return { targets, skipped, options };
}

function stagedFiles(root) {
  return git(root, [
    "diff",
    "--cached",
    "--name-only",
    "--diff-filter=ACMR",
    "-z",
  ]);
}

export async function hasStagedTargets({ root = repoRoot } = {}) {
  const { targets } = await oxfmtTargets(root, stagedFiles(root));
  return targets.length > 0;
}

export async function main({
  root = repoRoot,
  explicit = [],
  log = console,
} = {}) {
  const useIndex = explicit.length === 0;
  const files = useIndex
    ? stagedFiles(root)
    : explicit.map((input) => repoPath(root, input));

  const { targets, skipped, options } = await oxfmtTargets(root, files, {
    requireFiles: !useIndex,
  });
  if (!useIndex) {
    for (const file of skipped) {
      log.error(`format-staged: skipping ${file}; Oxfmt does not format it.`);
    }
  }

  if (targets.length === 0) {
    return 0;
  }

  if (useIndex) {
    const dirty = new Set(git(root, ["diff", "--name-only", "-z"]));
    const partial = targets.filter((file) => dirty.has(file));
    if (partial.length > 0) {
      for (const file of partial) {
        log.error(`format-staged: ${file} has unstaged changes.`);
      }
      log.error(
        "format-staged: stage the whole file or stash the edit, then retry.",
      );
      return 1;
    }
  }

  const writes = [];
  for (const file of targets) {
    const path = resolve(root, file);
    const source = readFileSync(path, "utf8");
    let result;
    try {
      result = await oxfmt.format(path, source, options);
    } catch (error) {
      log.error(`format-staged: Oxfmt failed on ${file}.`);
      log.error(String(error?.message ?? error));
      return 1;
    }
    if (result.errors.length > 0) {
      log.error(`format-staged: Oxfmt failed on ${file}.`);
      for (const error of result.errors) {
        log.error(error.codeframe ?? error.message);
      }
      return 1;
    }
    if (result.code !== source) {
      writes.push({ file, path, formatted: result.code });
    }
  }

  for (const { path, formatted } of writes) {
    writeFileSync(path, formatted);
  }

  if (useIndex && writes.length > 0) {
    git(root, ["add", "--", ...writes.map(({ file }) => file)]);
  }

  if (writes.length === 0) {
    log.log("format-staged: nothing to change.");
  } else if (useIndex) {
    log.log(
      `format-staged: formatted and re-staged ${writes.length} of ${targets.length} staged files.`,
    );
  } else {
    log.log(
      `format-staged: formatted ${writes.length} of ${targets.length} files.`,
    );
  }
  return 0;
}

export async function run(argv = [], { root = repoRoot, log = console } = {}) {
  const check = argv.includes(CHECK_STAGED);
  const unknown = argv.filter(
    (arg) => arg.startsWith("--") && arg !== "--" && arg !== CHECK_STAGED,
  );
  const explicit = argv.filter((arg) => arg !== "--" && arg !== CHECK_STAGED);
  if (unknown.length > 0) {
    log.error(`format-staged: unknown option ${unknown[0]}.`);
    return 2;
  }
  if (check && explicit.length > 0) {
    log.error(`format-staged: ${CHECK_STAGED} takes no paths.`);
    return 2;
  }
  try {
    if (check) {
      return (await hasStagedTargets({ root })) ? 0 : 1;
    }
    return await main({ root, explicit, log });
  } catch (error) {
    log.error(`format-staged: ${error.message}`);
    return check ? 2 : 1;
  }
}

const entry = process.argv[1] ? realpathSync(process.argv[1]) : "";
if (entry === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = await run(args);
}
