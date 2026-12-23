// Locate, read, and format tracked and staged Markdown files.
import { execFileSync } from "node:child_process";
import nodePath from "node:path";
import oxfmtConfig from "./oxfmt-config.js";
import { readFileSync } from "node:fs";

/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly isIgnored: (file: string) => boolean }} OxfmtOptions */
/** @typedef {{ readonly markdownlintCli: string, readonly oxfmtBin: string }} Tools */
/** @typedef {{ readonly blobs: Readonly<Record<string, string>>, readonly isStaged: boolean }} ReadSourceOptions */
/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly isIgnored: (file: string) => boolean, readonly stagedBlobs: Readonly<Record<string, string>> }} FileNeedsFormattingContext */
/** @typedef {{ readonly fix: boolean, readonly repositoryRoot: string }} RepositoryContext */
/** @typedef {{ readonly repositoryRoot: string, readonly stagedMode: boolean }} ModeContext */

const { isOxfmtSupported, readOxfmtConfig } = oxfmtConfig,
  { join, resolve } = nodePath,
  {
    buildStagedBlobs,
    fileNeedsFormatting,
    git,
    prepareOxfmt,
    readSource,
    toolPaths,
  } = {
    /**
    @param {readonly string[]} files
    @param {ModeContext} context
    @returns {Record<string, string>}
    */
    buildStagedBlobs: (files, { repositoryRoot, stagedMode }) => {
      /** @type {Record<string, string>} */
      const stagedBlobs = {};

      if (stagedMode) {
        for (const file of files) {
          stagedBlobs[file] = execFileSync("git", ["show", `:${file}`], {
            cwd: repositoryRoot,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
          });
        }
      }

      return stagedBlobs;
    },
    /**
    @param {string} file
    @param {FileNeedsFormattingContext} context
    @param {ModeContext} mode
    @returns {Promise<boolean>}
    */
    fileNeedsFormatting: async (
      file,
      { getOptions, isIgnored, stagedBlobs },
      { repositoryRoot, stagedMode },
    ) => {
      if (!isOxfmtSupported(file) || isIgnored(file)) {
        return false;
      }

      const { format } = await import("oxfmt"),
        options = getOptions(),
        path = resolve(repositoryRoot, file),
        source = readSource(file, path, {
          blobs: stagedBlobs,
          isStaged: stagedMode,
        }),
        result = await format(path, source, options);
      return result.errors.length > 0 || result.code !== source;
    },
    /**
    @param {readonly string[]} gitArguments
    @param {string} repositoryRoot
    @returns {string[]}
    */
    git: (gitArguments, repositoryRoot) => {
      const returnValue = execFileSync("git", [...gitArguments], {
        cwd: repositoryRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      })
        .split("\0")
        .filter(Boolean);
      return returnValue;
    },
    /**
    @param {readonly string[]} files
    @param {string} oxfmtBin
    @param {RepositoryContext} context
    @returns {OxfmtOptions}
    */
    prepareOxfmt: (files, oxfmtBin, { fix, repositoryRoot }) => {
      const { isIgnored, options } = readOxfmtConfig(repositoryRoot);

      if (fix) {
        const targets = files.filter(
          (file) => isOxfmtSupported(file) && !isIgnored(file),
        );
        if (targets.length > 0) {
          execFileSync(process.execPath, [oxfmtBin, "--write", ...targets], {
            cwd: repositoryRoot,
            stdio: "inherit",
          });
        }
      }

      return { getOptions: () => options, isIgnored };
    },
    /**
    @param {string} file
    @param {string} path
    @param {ReadSourceOptions} options
    @returns {string}
    */
    readSource: (file, path, { blobs, isStaged }) => {
      if (isStaged) {
        if (!Object.hasOwn(blobs, file)) {
          throw new Error(`check-documentation: missing staged blob ${file}`);
        }
        return blobs[file];
      }
      return readFileSync(path, "utf8");
    },
    /**
    @param {string} repositoryRoot
    @returns {Tools}
    */
    toolPaths: (repositoryRoot) => {
      const returnValue = {
        markdownlintCli: join(
          repositoryRoot,
          "node_modules",
          "markdownlint-cli2",
          "markdownlint-cli2-bin.mjs",
        ),
        oxfmtBin: join(repositoryRoot, "node_modules", "oxfmt", "bin", "oxfmt"),
      };
      return returnValue;
    },
  },
  moduleExports = {
    buildStagedBlobs,
    fileNeedsFormatting,
    git,
    prepareOxfmt,
    readSource,
    toolPaths,
  };

export default moduleExports;
