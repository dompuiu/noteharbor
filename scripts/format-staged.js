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
import { readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import entryPath from "./entry.js";
import { execFileSync } from "node:child_process";
import nodePath from "node:path";
import oxfmtConfig from "./oxfmt-config.js";

const functions = {
    /**
    @param {{   log: Pick<Console, "log" | "error">,   options: import("oxfmt").FormatConfig,   root: string,   targets: string[],   useIndex: boolean, }} context
    @returns {Promise<number>}
    */
    applyFormatting: async function applyFormatting({
      log,
      options,
      root,
      targets,
      useIndex,
    }) {
      const writes = await collectWrites({ log, options, root, targets });
      if (writes === undefined) {
        return 1;
      }
      writeFormattedFiles(root, writes, useIndex);
      logWriteSummary(log, {
        targetCount: targets.length,
        useIndex,
        writeCount: writes.length,
      });
      return 0;
    },
    /**
    @param {{ check: boolean, explicit: string[], unknown: string[] }} parsed
    @param {Pick<Console, "log" | "error">} log
    @returns {number}
    */
    argumentError: function argumentError({ check, explicit, unknown }, log) {
      if (unknown.length > 0) {
        log.error(`format-staged: unknown option ${unknown[0]}.`);
        return 2;
      }
      if (check && explicit.length > 0) {
        log.error(`format-staged: ${CHECK_STAGED} takes no paths.`);
        return 2;
      }
      return 0;
    },
    /**
    @param {string} root
    @param {string} file
    @param {{ isIgnored: (file: string) => boolean, requireFiles: boolean }} options
    @returns {boolean | undefined}
    */
    classifyOxfmtFile: function classifyOxfmtFile(
      root,
      file,
      { isIgnored, requireFiles },
    ) {
      const path = resolve(root, file),
        stats = statSync(path, { throwIfNoEntry: false });
      if (!stats?.isFile()) {
        if (requireFiles) {
          throw new Error(`${file} is not a file`);
        }
        return;
      }
      return isOxfmtSupported(file) && !isIgnored(file);
    },
    /**
    @param {{   log: Pick<Console, "log" | "error">,   options: import("oxfmt").FormatConfig,   root: string,   targets: string[], }} context
    @returns {Promise<Array<{ file: string, formatted: string, path: string }> | undefined>}
    */
    collectWrites: async function collectWrites({
      log,
      options,
      root,
      targets,
    }) {
      const writes = [];
      for (const file of targets) {
        const path = resolve(root, file),
          prepared = await prepareFile(path, file, { log, options });
        if (!prepared.ok) {
          return;
        }
        if (prepared.write) {
          writes.push(prepared.write);
        }
      }
      return writes;
    },
    /**
    @param {{   check: boolean,   explicit: string[],   log: Pick<Console, "log" | "error">,   root: string, }} context
    @returns {Promise<number>}
    */
    dispatch: async function dispatch({ check, explicit, log, root }) {
      const run = async function run() {
        if (check) {
          if (await hasStagedTargets({ root })) {
            return 0;
          }
          return 1;
        }
        return await main({ explicit, log, root });
      };

      try {
        return await run();
      } catch (error) {
        log.error(`format-staged: ${/** @type {Error} */ (error).message}`);
        if (check) {
          return 2;
        }
        return 1;
      }
    },
    /**
    @param {unknown} error
    @returns {string}
    */
    formatErrorMessage: function formatErrorMessage(error) {
      return String(
        /** @type {{ message?: unknown } | null | undefined} */ (error)
          ?.message ?? error,
      );
    },
    /**
    @param {string} path
    @param {string} source
    @param {import("oxfmt").FormatConfig} options
    @returns {Promise<   | { code: string, ok: true }   | { messages: string[], ok: false } >}
    */
    formatSource: async function formatSource(path, source, options) {
      let result;
      try {
        result = await oxfmt.format(path, source, options);
      } catch (error) {
        return { messages: [formatErrorMessage(error)], ok: false };
      }
      if (result.errors.length > 0) {
        return {
          messages: result.errors.map(
            (error) => error.codeframe ?? error.message,
          ),
          ok: false,
        };
      }
      return { code: result.code, ok: true };
    },
    /**
    @param {string} root
    @param {string[]} arguments_
    @returns {string[]}
    */
    git: function git(root, arguments_) {
      return execFileSync("git", arguments_, {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      })
        .split("\0")
        .filter(Boolean);
    },
    /**
    @param {string} root
    @param {string[]} targets
    @param {Pick<Console, "log" | "error">} log
    @returns {boolean}
    */
    hasPartialChanges: function hasPartialChanges(root, targets, log) {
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
    },
    /**
    @param {{ root?: string }} [options]
    @returns {Promise<boolean>}
    */
    hasStagedTargets: async function hasStagedTargets({
      root = repositoryRoot,
    } = {}) {
      const { targets } = await oxfmtTargets(root, stagedFiles(root));
      return targets.length > 0;
    },
    /**
    @param {Pick<Console, "log" | "error">} log
    @param {string} file
    @param {string[]} messages
    @returns {void}
    */
    logFormatFailure: function logFormatFailure(log, file, messages) {
      log.error(`format-staged: Oxfmt failed on ${file}.`);
      for (const message of messages) {
        log.error(message);
      }
    },
    /**
    @param {Pick<Console, "log" | "error">} log
    @param {string[]} skipped
    @returns {void}
    */
    logSkipped: function logSkipped(log, skipped) {
      for (const file of skipped) {
        log.error(`format-staged: skipping ${file}; Oxfmt does not format it.`);
      }
    },
    /**
    @param {Pick<Console, "log" | "error">} log
    @param {{ targetCount: number, useIndex: boolean, writeCount: number }} summary
    @returns {void}
    */
    logWriteSummary: function logWriteSummary(
      log,
      { targetCount, useIndex, writeCount },
    ) {
      if (writeCount === 0) {
        log.log("format-staged: nothing to change.");
      } else if (useIndex) {
        log.log(
          `format-staged: formatted and re-staged ${writeCount} of ${targetCount} staged files.`,
        );
      } else {
        log.log(
          `format-staged: formatted ${writeCount} of ${targetCount} files.`,
        );
      }
    },
    /**
    @param {{   root?: string,   explicit?: string[],   log?: Pick<Console, "log" | "error">, }} [options]
    @returns {Promise<number>}
    */
    main: async function main({
      root = repositoryRoot,
      explicit = [],
      log = console,
    } = {}) {
      const isUseIndex = explicit.length === 0,
        files = mainFiles(root, explicit),
        { options, skipped, targets } = await oxfmtTargets(root, files, {
          requireFiles: !isUseIndex,
        });
      if (!isUseIndex) {
        logSkipped(log, skipped);
      }

      if (targets.length === 0) {
        return 0;
      }

      if (isUseIndex && hasPartialChanges(root, targets, log)) {
        return 1;
      }

      return await applyFormatting({
        log,
        options,
        root,
        targets,
        useIndex: isUseIndex,
      });
    },
    /**
    @param {string} root
    @param {string[]} explicit
    @returns {string[]}
    */
    mainFiles: function mainFiles(root, explicit) {
      if (explicit.length === 0) {
        return stagedFiles(root);
      }
      return explicit.map((input) => repositoryPath(root, input));
    },
    /**
    @param {string} root
    @param {string[]} files
    @param {{ requireFiles?: boolean }} [options]
    @returns {Promise<{ targets: string[], skipped: string[], options: import("oxfmt").FormatConfig }>}
    */
    oxfmtTargets: async function oxfmtTargets(
      root,
      files,
      { requireFiles = false } = {},
    ) {
      const { options, isIgnored } = readOxfmtConfig(root),
        targets = [],
        skipped = [],
        uniqueFiles = new Set(files);
      for (const file of uniqueFiles) {
        const supported = classifyOxfmtFile(root, file, {
          isIgnored,
          requireFiles,
        });
        if (supported === undefined) {
          continue;
        }
        if (supported) {
          targets.push(file);
        } else {
          skipped.push(file);
        }
      }
      return { options, skipped, targets };
    },
    /**
    @param {string[]} argv
    @returns {{ check: boolean, explicit: string[], unknown: string[] }}
    */
    parseArguments: function parseArguments(argv) {
      const isCheck = argv.includes(CHECK_STAGED),
        explicit = argv.filter(
          (argument) => argument !== "--" && argument !== CHECK_STAGED,
        ),
        unknown = argv.filter((argument) => {
          const returnValue =
            argument.startsWith("--") &&
            argument !== "--" &&
            argument !== CHECK_STAGED;
          return returnValue;
        });
      return { check: isCheck, explicit, unknown };
    },
    /**
    @param {string} path
    @param {string} file
    @param {{   log: Pick<Console, "log" | "error">,   options: import("oxfmt").FormatConfig, }} context
    @returns {Promise<   | { ok: false }   | { ok: true, write?: { file: string, formatted: string, path: string } } >}
    */
    prepareFile: async function prepareFile(path, file, { log, options }) {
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
    },
    /**
    @param {string} root
    @param {string} input
    @returns {string}
    */
    repositoryPath: function repositoryPath(root, input) {
      const path = resolve(input),
        related = relative(root, path);
      if (
        related === "" ||
        related === ".." ||
        related.startsWith(`..${sep}`) ||
        isAbsolute(related)
      ) {
        throw new Error(`${input} is outside ${root}`);
      }
      return related.split(sep).join("/");
    },
    /**
    @param {{ argv?: string[], root?: string, log?: Pick<Console, "log" | "error"> }} [options]
    @returns {Promise<number>}
    */
    run: async function run({
      argv = [],
      root = repositoryRoot,
      log = console,
    } = {}) {
      const parsed = parseArguments(argv),
        invalid = argumentError(parsed, log);
      if (invalid !== 0) {
        return invalid;
      }
      return await dispatch({ ...parsed, log, root });
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: function setExitCode(code) {
      process.exitCode = code;
    },
    /**
    @param {string} root
    @returns {string[]}
    */
    stagedFiles: function stagedFiles(root) {
      return git(root, [
        "diff",
        "--cached",
        "--name-only",
        "--diff-filter=ACMR",
        "-z",
      ]);
    },
    /**
    @param {string} root
    @param {Array<{ file: string, formatted: string, path: string }>} writes
    @param {boolean} isUseIndex
    @returns {void}
    */
    writeFormattedFiles: function writeFormattedFiles(
      root,
      writes,
      isUseIndex,
    ) {
      for (const { path, formatted } of writes) {
        writeFileSync(path, formatted);
      }
      if (isUseIndex && writes.length > 0) {
        git(root, ["add", "--", ...writes.map(({ file }) => file)]);
      }
    },
  },
  {
    applyFormatting,
    argumentError,
    classifyOxfmtFile,
    collectWrites,
    dispatch,
    formatErrorMessage,
    formatSource,
    git,
    hasPartialChanges,
    hasStagedTargets,
    logFormatFailure,
    logSkipped,
    logWriteSummary,
    main,
    mainFiles,
    oxfmtTargets,
    parseArguments,
    prepareFile,
    repositoryPath,
    run,
    setExitCode,
    stagedFiles,
    writeFormattedFiles,
  } = functions,
  { isOxfmtSupported, readOxfmtConfig } = oxfmtConfig,
  { isAbsolute, relative, resolve, sep } = nodePath,
  CHECK_STAGED = "--check-staged",
  arguments_ = process.argv.slice(2),
  repositoryRoot = resolve(import.meta.dirname, ".."),
  entry = entryPath(process.argv[1]),
  moduleExports = {
    hasStagedTargets,
    main,
    run,
  };

/** @type {typeof import("oxfmt")} */
let oxfmt,
  isOxfmtMissing = false;
try {
  oxfmt = await import("oxfmt");
} catch {
  console.error("format-staged: oxfmt is not installed; run pnpm install.");
  isOxfmtMissing = true;
}

if (entry === realpathSync(import.meta.filename)) {
  if (isOxfmtMissing) {
    if (arguments_.includes(CHECK_STAGED)) {
      setExitCode(2);
    } else {
      setExitCode(1);
    }
  } else {
    setExitCode(await run({ argv: arguments_ }));
  }
}

export default moduleExports;
