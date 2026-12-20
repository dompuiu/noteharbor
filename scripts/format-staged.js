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
import { isAbsolute, relative, resolve, sep } from "node:path";
import { isOxfmtSupported, readOxfmtConfig } from "./oxfmt-config.js";
import { readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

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
 * @param {string} file
 * @param {{ isIgnored: (file: string) => boolean, requireFiles: boolean }} options
 * @returns {boolean | null}
 */
function classifyOxfmtFile(root, file, { isIgnored, requireFiles }) {
  const path = resolve(root, file),
    stats = statSync(path, { throwIfNoEntry: false });
  if (!stats?.isFile()) {
    if (requireFiles) {
      throw new Error(`${file} is not a file`);
    }
    return null;
  }
  return isOxfmtSupported(file) && !isIgnored(file);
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
    const supported = classifyOxfmtFile(root, file, {
      isIgnored,
      requireFiles,
    });
    if (supported === null) {
      continue;
    }
    if (supported) {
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
async function hasStagedTargets({ root = repoRoot } = {}) {
  const { targets } = await oxfmtTargets(root, stagedFiles(root));
  return targets.length > 0;
}

/**
 * @param {Pick<Console, "log" | "error">} log
 * @param {string[]} skipped
 * @returns {void}
 */
function logSkipped(log, skipped) {
  for (const file of skipped) {
    log.error(`format-staged: skipping ${file}; Oxfmt does not format it.`);
  }
}

/**
 * @param {string} root
 * @param {string[]} targets
 * @param {Pick<Console, "log" | "error">} log
 * @returns {boolean}
 */
function hasPartialChanges(root, targets, log) {
  const dirty = new Set(git(root, ["diff", "--name-only", "-z"])),
    partial = targets.filter((file) => dirty.has(file));
  if (partial.length === 0) {
    return false;
  }
  for (const file of partial) {
    log.error(`format-staged: ${file} has unstaged changes.`);
  }
  log.error(
    "format-staged: stage the whole file or stash the edit, then retry.",
  );
  return true;
}

/**
 * @param {unknown} error
 * @returns {string}
 */
function formatErrorMessage(error) {
  return String(
    /** @type {{ message?: unknown } | null | undefined} */ (error)?.message ??
      error,
  );
}

/**
 * @param {string} path
 * @param {string} source
 * @param {import("oxfmt").FormatConfig} options
 * @returns {Promise<
 *   | { code: string, ok: true }
 *   | { messages: string[], ok: false }
 * >}
 */
async function formatSource(path, source, options) {
  try {
    const result = await oxfmt.format(path, source, options);
    if (result.errors.length > 0) {
      return {
        messages: result.errors.map(
          (error) => error.codeframe ?? error.message,
        ),
        ok: false,
      };
    }
    return { code: result.code, ok: true };
  } catch (error) {
    return { messages: [formatErrorMessage(error)], ok: false };
  }
}

/**
 * @param {Pick<Console, "log" | "error">} log
 * @param {string} file
 * @param {string[]} messages
 * @returns {void}
 */
function logFormatFailure(log, file, messages) {
  log.error(`format-staged: Oxfmt failed on ${file}.`);
  for (const message of messages) {
    log.error(message);
  }
}

/**
 * @param {string} path
 * @param {string} file
 * @param {{
 *   log: Pick<Console, "log" | "error">,
 *   options: import("oxfmt").FormatConfig,
 * }} context
 * @returns {Promise<
 *   | { ok: false }
 *   | { ok: true, write?: { file: string, formatted: string, path: string } }
 * >}
 */
async function prepareFile(path, file, { log, options }) {
  const source = readFileSync(path, "utf8"),
    outcome = await formatSource(path, source, options);
  if (!outcome.ok) {
    logFormatFailure(log, file, outcome.messages);
    return { ok: false };
  }
  if (outcome.code !== source) {
    return {
      ok: true,
      write: { file, formatted: outcome.code, path },
    };
  }
  return { ok: true };
}

/**
 * @param {{
 *   log: Pick<Console, "log" | "error">,
 *   options: import("oxfmt").FormatConfig,
 *   root: string,
 *   targets: string[],
 * }} context
 * @returns {Promise<Array<{ file: string, formatted: string, path: string }> | null>}
 */
async function collectWrites({ log, options, root, targets }) {
  const writes = [];
  for (const file of targets) {
    const path = resolve(root, file),
      prepared = await prepareFile(path, file, { log, options });
    if (!prepared.ok) {
      return null;
    }
    if (prepared.write) {
      writes.push(prepared.write);
    }
  }
  return writes;
}

/**
 * @param {string} root
 * @param {Array<{ file: string, formatted: string, path: string }>} writes
 * @param {boolean} useIndex
 * @returns {void}
 */
function writeFormattedFiles(root, writes, useIndex) {
  for (const { path, formatted } of writes) {
    writeFileSync(path, formatted);
  }
  if (useIndex && writes.length > 0) {
    git(root, ["add", "--", ...writes.map(({ file }) => file)]);
  }
}

/**
 * @param {Pick<Console, "log" | "error">} log
 * @param {{ targetCount: number, useIndex: boolean, writeCount: number }} summary
 * @returns {void}
 */
function logWriteSummary(log, { targetCount, useIndex, writeCount }) {
  if (writeCount === 0) {
    log.log("format-staged: nothing to change.");
  } else if (useIndex) {
    log.log(
      `format-staged: formatted and re-staged ${writeCount} of ${targetCount} staged files.`,
    );
  } else {
    log.log(`format-staged: formatted ${writeCount} of ${targetCount} files.`);
  }
}

/**
 * @param {{
 *   log: Pick<Console, "log" | "error">,
 *   options: import("oxfmt").FormatConfig,
 *   root: string,
 *   targets: string[],
 *   useIndex: boolean,
 * }} context
 * @returns {Promise<number>}
 */
async function applyFormatting({ log, options, root, targets, useIndex }) {
  const writes = await collectWrites({ log, options, root, targets });
  if (writes === null) {
    return 1;
  }
  writeFormattedFiles(root, writes, useIndex);
  logWriteSummary(log, {
    targetCount: targets.length,
    useIndex,
    writeCount: writes.length,
  });
  return 0;
}

/**
 * @param {{
 *   root?: string,
 *   explicit?: string[],
 *   log?: Pick<Console, "log" | "error">,
 * }} [options]
 * @returns {Promise<number>}
 */
async function main({ root = repoRoot, explicit = [], log = console } = {}) {
  const useIndex = explicit.length === 0,
    files = useIndex
      ? stagedFiles(root)
      : explicit.map((input) => repoPath(root, input)),
    { options, skipped, targets } = await oxfmtTargets(root, files, {
      requireFiles: !useIndex,
    });
  if (!useIndex) {
    logSkipped(log, skipped);
  }

  if (targets.length === 0) {
    return 0;
  }

  if (useIndex && hasPartialChanges(root, targets, log)) {
    return 1;
  }

  return await applyFormatting({ log, options, root, targets, useIndex });
}

/**
 * @param {string[]} argv
 * @returns {{ check: boolean, explicit: string[], unknown: string[] }}
 */
function parseArgs(argv) {
  const check = argv.includes(CHECK_STAGED),
    explicit = argv.filter((arg) => arg !== "--" && arg !== CHECK_STAGED),
    unknown = argv.filter(
      (arg) => arg.startsWith("--") && arg !== "--" && arg !== CHECK_STAGED,
    );
  return { check, explicit, unknown };
}

/**
 * @param {{ check: boolean, explicit: string[], unknown: string[] }} parsed
 * @param {Pick<Console, "log" | "error">} log
 * @returns {number}
 */
function argumentError({ check, explicit, unknown }, log) {
  if (unknown.length > 0) {
    log.error(`format-staged: unknown option ${unknown[0]}.`);
    return 2;
  }
  if (check && explicit.length > 0) {
    log.error(`format-staged: ${CHECK_STAGED} takes no paths.`);
    return 2;
  }
  return 0;
}

/**
 * @param {{
 *   check: boolean,
 *   explicit: string[],
 *   log: Pick<Console, "log" | "error">,
 *   root: string,
 * }} context
 * @returns {Promise<number>}
 */
async function dispatch({ check, explicit, log, root }) {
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

/**
 * @param {string[]} [argv]
 * @param {{ root?: string, log?: Pick<Console, "log" | "error"> }} [options]
 * @returns {Promise<number>}
 */
async function run(argv = [], { root = repoRoot, log = console } = {}) {
  const parsed = parseArgs(argv),
    invalid = argumentError(parsed, log);
  if (invalid !== 0) {
    return invalid;
  }
  return await dispatch({ ...parsed, log, root });
}

export { hasStagedTargets, main, run };

if (entry === realpathSync(import.meta.filename)) {
  process.exitCode = await run(args);
}
