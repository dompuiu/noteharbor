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

/** @typedef {{ readonly error: (message: string) => void, readonly log: (message: string) => void }} Logger */
/** @typedef {{ readonly isIgnored: (file: string) => boolean, readonly requireFiles: boolean }} ClassifyOptions */
/** @typedef {{ readonly file: string, readonly formatted: string, readonly path: string }} Write */
/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly log: Logger, readonly root: string, readonly targets: readonly string[], readonly useIndex: boolean }} ApplyContext */
/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly log: Logger, readonly root: string, readonly targets: readonly string[] }} CollectContext */
/** @typedef {{ readonly check: boolean, readonly explicit: readonly string[], readonly unknown: readonly string[] }} ParsedArguments */
/** @typedef {{ readonly check: boolean, readonly explicit: readonly string[], readonly log: Logger, readonly root: string }} DispatchContext */
/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly log: Logger }} PrepareContext */
/** @typedef {{ readonly argv?: readonly string[], readonly log?: Logger, readonly root?: string }} RunOptions */

const loadOxfmt = async () => {
    try {
      return await import("oxfmt");
    } catch {
      console.error("format-staged: oxfmt is not installed; run pnpm install.");
      return void 0;
    }
  },
  oxfmt = await loadOxfmt(),
  isOxfmtMissing = oxfmt === undefined,
  { isOxfmtSupported, readOxfmtConfig } = oxfmtConfig,
  { isAbsolute, relative, resolve, sep } = nodePath,
  CHECK_STAGED = "--check-staged",
  repositoryRoot = resolve(import.meta.dirname, ".."),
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
  } = {
    /**
    @param {ApplyContext} context
    @returns {Promise<number>}
    */
    applyFormatting: async ({ getOptions, log, root, targets, useIndex }) => {
      const writes = await collectWrites({
        getOptions,
        log,
        root,
        targets,
      });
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
    @param {ParsedArguments} parsed
    @param {Logger} log
    @returns {number}
    */
    argumentError: ({ check, explicit, unknown }, log) => {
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
    @param {ClassifyOptions} options
    @returns {boolean | undefined}
    */
    classifyOxfmtFile: (root, file, { isIgnored, requireFiles }) => {
      const path = resolve(root, file),
        stats = statSync(path, { throwIfNoEntry: false });
      if (stats === undefined || !stats.isFile()) {
        if (requireFiles) {
          throw new Error(`${file} is not a file`);
        }
        return void 0;
      }
      return isOxfmtSupported(file) && !isIgnored(file);
    },
    /**
    @param {CollectContext} context
    @returns {Promise<readonly Write[] | undefined>}
    */
    collectWrites: async ({ getOptions, log, root, targets }) => {
      /** @type {Write[]} */
      const writes = [];
      for (const file of targets) {
        const path = resolve(root, file),
          prepared = await prepareFile(path, file, { getOptions, log });
        if (!prepared.ok) {
          return void 0;
        }
        if (prepared.write) {
          writes.push(prepared.write);
        }
      }
      return writes;
    },
    /**
    @param {DispatchContext} context
    @returns {Promise<number>}
    */
    dispatch: async ({ check, explicit, log, root }) => {
      const run = async function run() {
        if (check) {
          if (await hasStagedTargets({ root })) {
            return 0;
          }
          return 1;
        }
        return main({ explicit, log, root });
      };

      try {
        return await run();
      } catch (error) {
        log.error(`format-staged: ${formatErrorMessage(error)}`);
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
    formatErrorMessage: (error) => {
      if (typeof error === "object" && error !== null && "message" in error) {
        const message = error.message;
        if (typeof message === "string") {
          return message;
        }
        if (
          typeof message === "number" ||
          typeof message === "boolean" ||
          typeof message === "bigint"
        ) {
          return String(message);
        }
      }
      return String(error);
    },
    /**
    @param {string} path
    @param {string} source
    @param {() => import("oxfmt").FormatConfig} getOptions
    @returns {Promise<   | { code: string, ok: true }   | { messages: string[], ok: false } >}
    */
    formatSource: async (path, source, getOptions) => {
      if (oxfmt === undefined) {
        return { messages: ["oxfmt is not installed."], ok: false };
      }
      const formatter = oxfmt,
        attempt = async () => {
          try {
            return {
              result: await formatter.format(path, source, getOptions()),
            };
          } catch (error) {
            return { error };
          }
        },
        outcome = await attempt();
      if ("error" in outcome) {
        return { messages: [formatErrorMessage(outcome.error)], ok: false };
      }
      if (outcome.result.errors.length > 0) {
        const messages = Array.from(
          outcome.result.errors,
          /** @param {{ readonly codeframe?: string | null, readonly message: string }} error */ (
            error,
          ) => error.codeframe ?? error.message,
        );
        return { messages, ok: false };
      }
      return { code: outcome.result.code, ok: true };
    },
    /**
    @param {string} root
    @param {readonly string[]} arguments_
    @returns {string[]}
    */
    git: (root, arguments_) => {
      const returnValue = execFileSync("git", [...arguments_], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      })
        .split("\0")
        .filter(Boolean);
      return returnValue;
    },
    /**
    @param {string} root
    @param {readonly string[]} targets
    @param {Logger} log
    @returns {boolean}
    */
    hasPartialChanges: (root, targets, log) => {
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
    @param {{ readonly root?: string }} [options]
    @returns {Promise<boolean>}
    */
    hasStagedTargets: async ({ root = repositoryRoot } = {}) => {
      const { targets } = await oxfmtTargets(root, stagedFiles(root));
      return targets.length > 0;
    },
    /**
    @param {Logger} log
    @param {string} file
    @param {readonly string[]} messages
    @returns {void}
    */
    logFormatFailure: (log, file, messages) => {
      log.error(`format-staged: Oxfmt failed on ${file}.`);
      for (const message of messages) {
        log.error(message);
      }
    },
    /**
    @param {Logger} log
    @param {readonly string[]} skipped
    @returns {void}
    */
    logSkipped: (log, skipped) => {
      for (const file of skipped) {
        log.error(`format-staged: skipping ${file}; Oxfmt does not format it.`);
      }
    },
    /**
    @param {Logger} log
    @param {{ readonly targetCount: number, readonly useIndex: boolean, readonly writeCount: number }} summary
    @returns {void}
    */
    logWriteSummary: (log, { targetCount, useIndex, writeCount }) => {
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
    @param {{ readonly explicit?: readonly string[], readonly log?: Logger, readonly root?: string }} [options]
    @returns {Promise<number>}
    */
    main: async ({
      root = repositoryRoot,
      explicit = [],
      log = console,
    } = {}) => {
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

      return applyFormatting({
        getOptions: () => options,
        log,
        root,
        targets,
        useIndex: isUseIndex,
      });
    },
    /**
    @param {string} root
    @param {readonly string[]} explicit
    @returns {string[]}
    */
    mainFiles: (root, explicit) => {
      if (explicit.length === 0) {
        return stagedFiles(root);
      }
      return explicit.map((input) => repositoryPath(root, input));
    },
    /**
    @param {string} root
    @param {readonly string[]} files
    @param {{ readonly requireFiles?: boolean }} [options]
    @returns {Promise<{ options: import("oxfmt").FormatConfig, skipped: string[], targets: string[] }>}
    */
    oxfmtTargets: async (root, files, { requireFiles = false } = {}) => {
      const { options, isIgnored } = readOxfmtConfig(root),
        resolvedOptions = await Promise.resolve(options),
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
      return { options: resolvedOptions, skipped, targets };
    },
    /**
    @param {readonly string[]} argv
    @returns {{ check: boolean, explicit: string[], unknown: string[] }}
    */
    parseArguments: (argv) => {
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
    @param {PrepareContext} context
    @returns {Promise<   | { ok: false }   | { ok: true, write?: Write } >}
    */
    prepareFile: async (path, file, { getOptions, log }) => {
      const source = readFileSync(path, "utf8"),
        outcome = await formatSource(path, source, getOptions);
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
    repositoryPath: (root, input) => {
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
    @param {RunOptions} [options]
    @returns {Promise<number>}
    */
    run: async ({ argv = [], root = repositoryRoot, log = console } = {}) => {
      const parsed = parseArguments(argv),
        invalid = argumentError(parsed, log);
      if (invalid !== 0) {
        return invalid;
      }
      return dispatch({ ...parsed, log, root });
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: (code) => {
      process.exitCode = code;
    },
    /**
    @param {string} root
    @returns {string[]}
    */
    stagedFiles: (root) => {
      const returnValue = git(root, [
        "diff",
        "--cached",
        "--name-only",
        "--diff-filter=ACMR",
        "-z",
      ]);
      return returnValue;
    },
    /**
    @param {string} root
    @param {readonly Write[]} writes
    @param {boolean} isUseIndex
    @returns {void}
    */
    writeFormattedFiles: (root, writes, isUseIndex) => {
      for (const { path, formatted } of writes) {
        writeFileSync(path, formatted);
      }
      if (isUseIndex && writes.length > 0) {
        git(root, ["add", "--", ...writes.map(({ file }) => file)]);
      }
    },
  },
  arguments_ = process.argv.slice(2),
  entry = entryPath(process.argv[1]),
  moduleExports = {
    hasStagedTargets,
    main,
    run,
  };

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
