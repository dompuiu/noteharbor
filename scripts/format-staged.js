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
import entryPath from "./entry.js";
import formatStagedFormat from "./format-staged-format.js";
import formatStagedGit from "./format-staged-git.js";
import formatStagedTargets from "./format-staged-targets.js";
import nodePath from "node:path";
import { realpathSync } from "node:fs";

/** @typedef {{ readonly error: (message: string) => void, readonly log: (message: string) => void }} Logger */
/** @typedef {{ readonly check: boolean, readonly explicit: readonly string[], readonly unknown: readonly string[] }} ParsedArguments */
/** @typedef {{ readonly check: boolean, readonly explicit: readonly string[], readonly log: Logger, readonly root: string }} DispatchContext */
/** @typedef {{ readonly argv?: readonly string[], readonly log?: Logger, readonly root?: string }} RunOptions */

const { isOxfmtMissing } = formatStagedFormat,
  { hasPartialChanges } = formatStagedGit,
  { applyFormatting, hasStagedTargets, logSkipped, mainFiles, oxfmtTargets } =
    formatStagedTargets,
  { resolve } = nodePath,
  CHECK_STAGED = "--check-staged",
  repositoryRoot = resolve(import.meta.dirname, ".."),
  {
    argumentError,
    collectFormatTargets,
    dispatch,
    dispatchAction,
    finalizeFormatting,
    main,
    parseArguments,
    run,
    setExitCode,
  } = {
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
    @param {readonly string[]} explicit
    @param {Logger} log
    @returns {Promise<{ readonly options: import("oxfmt").FormatConfig, readonly targets: readonly string[], readonly useIndex: boolean }>}
    */
    collectFormatTargets: async (root, explicit, log) => {
      const isUseIndex = explicit.length === 0,
        files = mainFiles(root, explicit),
        { options, skipped, targets } = await oxfmtTargets(root, files, {
          requireFiles: !isUseIndex,
        });
      if (!isUseIndex) {
        logSkipped(log, skipped);
      }
      return { options, targets, useIndex: isUseIndex };
    },
    /**
    @param {DispatchContext} context
    @returns {Promise<number>}
    */
    dispatch: async (context) => {
      try {
        return await dispatchAction(context);
      } catch (error) {
        context.log.error(
          `format-staged: ${formatStagedFormat.formatErrorMessage(error)}`,
        );
        if (context.check) {
          return 2;
        }
        return 1;
      }
    },
    /**
    @param {DispatchContext} context
    @returns {Promise<number>}
    */
    dispatchAction: async ({ check, explicit, log, root }) => {
      if (check) {
        if (await hasStagedTargets({ root })) {
          return 0;
        }
        return 1;
      }
      return main({ explicit, log, root });
    },
    /**
    @param {readonly string[]} targets
    @param {boolean} isUseIndex
    @param {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly log: Logger, readonly root: string }} context
    @returns {Promise<number>}
    */
    finalizeFormatting: async (
      targets,
      isUseIndex,
      { getOptions, log, root },
    ) => {
      if (targets.length === 0) {
        return 0;
      }
      if (isUseIndex && hasPartialChanges(root, targets, log)) {
        return 1;
      }
      return applyFormatting({
        getOptions,
        log,
        root,
        targets,
        useIndex: isUseIndex,
      });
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
      const { options, targets, useIndex } = await collectFormatTargets(
        root,
        explicit,
        log,
      );
      return finalizeFormatting(targets, useIndex, {
        getOptions: () => options,
        log,
        root,
      });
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
