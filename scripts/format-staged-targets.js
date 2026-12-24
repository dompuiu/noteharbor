// Collect Oxfmt targets, format writes, and apply them to the index.
import formatStagedFormat from "./format-staged-format.js";
import formatStagedGit from "./format-staged-git.js";
import nodePath from "node:path";
import oxfmtConfig from "./oxfmt-config.js";
import { statSync } from "node:fs";

/** @typedef {{ readonly error: (message: string) => void, readonly log: (message: string) => void }} Logger */
/** @typedef {{ readonly isIgnored: (file: string) => boolean, readonly requireFiles: boolean }} ClassifyOptions */
/** @typedef {{ readonly file: string, readonly formatted: string, readonly path: string }} Write */
/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly log: Logger, readonly root: string, readonly targets: readonly string[], readonly useIndex: boolean }} ApplyContext */
/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly log: Logger, readonly root: string, readonly targets: readonly string[] }} CollectContext */

const { prepareFile } = formatStagedFormat,
  { repositoryPath, stagedFiles, writeFormattedFiles } = formatStagedGit,
  { isOxfmtSupported, readOxfmtConfig } = oxfmtConfig,
  { resolve } = nodePath,
  repositoryRoot = resolve(import.meta.dirname, ".."),
  {
    applyFormatting,
    classifyOxfmtFile,
    collectWrites,
    hasStagedTargets,
    logSkipped,
    logWriteSummary,
    mainFiles,
    oxfmtTargets,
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
          // eslint-disable-next-line eslint/no-await-in-loop -- Stop at the first failure and log files in order.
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
    @param {{ readonly root?: string }} [options]
    @returns {Promise<boolean>}
    */
    hasStagedTargets: async ({ root = repositoryRoot } = {}) => {
      const { targets } = await oxfmtTargets(root, stagedFiles(root));
      return targets.length > 0;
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
        if (supported === true) {
          targets.push(file);
        } else if (supported === false) {
          skipped.push(file);
        }
      }
      return { options: resolvedOptions, skipped, targets };
    },
  },
  moduleExports = {
    applyFormatting,
    classifyOxfmtFile,
    collectWrites,
    hasStagedTargets,
    logSkipped,
    logWriteSummary,
    mainFiles,
    oxfmtTargets,
  };

export default moduleExports;
