// Format the staged files Oxfmt supports and re-stage them, so the commit
// Carries the formatted bytes and the gates that follow read the final content.
//
// `pnpm format:staged` reads the index. `node scripts/format-staged.js
// <file>...` formats those paths on disk for hand-running and leaves the index
// Alone.
//
// `pnpm format:staged -- --check-staged` only answers whether any staged file
// Is an Oxfmt target, so the commit hook can decide whether to run this script
// At all. It prints nothing, exits 0 when a file matches, 1 when none does, and
// 2 when the check cannot run.
//
// Staged mode refuses a file that also has unstaged changes. Formatting reads
// The working copy, including the unstaged edit, and `git add` would then
// Swallow that edit into the commit. Stage the whole file or stash the edit
// First.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { isOxfmtSupported, readOxfmtConfig } from "./oxfmt-config.js";

const CHECK_STAGED = "--check-staged",
  args = process.argv.slice(2),
  repoRoot = resolve(import.meta.dirname, ".."),
  entry = process.argv[1] ? realpathSync(process.argv[1]) : "";

/** @type {typeof import("oxfmt")} */
let oxfmt;
try {
  oxfmt = await import("oxfmt");
} catch {
  console.error("format-staged: oxfmt is not installed; run pnpm install.");
  process.exit(args.includes(CHECK_STAGED) ? 2 : 1);
}

/**
 * @param {string} root
 * @param {string[]} args
 * @returns {string[]}
 */
function git(root, args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  })
    .split("\0")
    .filter(Boolean);
}

/**
 * @param {string} root
 * @param {string} input
 * @returns {string}
 */
function repoPath(root, input) {
  const path = resolve(input),
    rel = relative(root, path);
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

/**
 * @param {string} root
 * @param {string[]} files
 * @param {{ requireFiles?: boolean }} [options]
 * @returns {Promise<{ targets: string[], skipped: string[], options: import("oxfmt").FormatConfig }>}
 */
async function oxfmtTargets(root, files, { requireFiles = false } = {}) {
  const { options, isIgnored } = readOxfmtConfig(root),
    targets = [],
    skipped = [];
  for (const file of new Set(files)) {
    const path = resolve(root, file),
      stats = statSync(path, { throwIfNoEntry: false });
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
  return { options, skipped, targets };
}

/**
 * @param {string} root
 * @returns {string[]}
 */
function stagedFiles(root) {
  return git(root, [
    "diff",
    "--cached",
    "--name-only",
    "--diff-filter=ACMR",
    "-z",
  ]);
}

/**
 * @param {{ root?: string }} [options]
 * @returns {Promise<boolean>}
 */
export async function hasStagedTargets({ root = repoRoot } = {}) {
  const { targets } = await oxfmtTargets(root, stagedFiles(root));
  return targets.length > 0;
}

/**
 * @param {{
 *   root?: string,
 *   explicit?: string[],
 *   log?: Pick<Console, "log" | "error">,
 * }} [options]
 * @returns {Promise<number>}
 */
export async function main({
  root = repoRoot,
  explicit = [],
  log = console,
} = {}) {
  const useIndex = explicit.length === 0,
    files = useIndex
      ? stagedFiles(root)
      : explicit.map((input) => repoPath(root, input)),
    { targets, skipped, options } = await oxfmtTargets(root, files, {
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
    const dirty = new Set(git(root, ["diff", "--name-only", "-z"])),
      partial = targets.filter((file) => dirty.has(file));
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

  {
    const writes = [];
    for (const file of targets) {
      const path = resolve(root, file),
        source = readFileSync(path, "utf8");
      let result;
      try {
        result = await oxfmt.format(path, source, options);
      } catch (error) {
        log.error(`format-staged: Oxfmt failed on ${file}.`);
        log.error(
          String(
            /** @type {{ message?: unknown } | null | undefined} */ (error)
              ?.message ?? error,
          ),
        );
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
        writes.push({ file, formatted: result.code, path });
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
  }
  return 0;
}

/**
 * @param {string[]} [argv]
 * @param {{ root?: string, log?: Pick<Console, "log" | "error"> }} [options]
 * @returns {Promise<number>}
 */
export async function run(argv = [], { root = repoRoot, log = console } = {}) {
  const check = argv.includes(CHECK_STAGED),
    unknown = argv.filter(
      (arg) => arg.startsWith("--") && arg !== "--" && arg !== CHECK_STAGED,
    ),
    explicit = argv.filter((arg) => arg !== "--" && arg !== CHECK_STAGED);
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
    return await main({ explicit, log, root });
  } catch (error) {
    log.error(`format-staged: ${/** @type {Error} */ (error).message}`);
    return check ? 2 : 1;
  }
}

if (entry === realpathSync(import.meta.filename)) {
  process.exitCode = await run(args);
}
