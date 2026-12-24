// Check Markdown formatting with Oxfmt and lint it with the repo's
// Markdownlint configuration.
//
// `pnpm lint:docs` checks every tracked Markdown file. `--staged` checks the
// Markdown blobs in the index, which is what the pre-commit hook checks, so an
// Unstaged edit cannot hide a staged problem. `pnpm fix:docs` formats tracked
// Files with Oxfmt and then applies markdownlint's automatic fixes, leaving
// Both unstaged; the hook never passes --fix, so a commit cannot rewrite the
// Working tree.
// `node scripts/check-documentation.js <file>...` checks just those files on disk.
import documentationFormat from "./documentation-format.js";
import documentationLint from "./documentation-lint.js";
import { existsSync } from "node:fs";
import nodePath from "node:path";

/** @typedef {{ readonly markdownlintCli: string, readonly oxfmtBin: string }} Tools */
/** @typedef {import("./documentation-format.js").OxfmtOptions} OxfmtOptions */

const { buildStagedBlobs, fileNeedsFormatting, git, prepareOxfmt, toolPaths } =
    documentationFormat,
  { exit, failFormatting, lintMarkdown } = documentationLint,
  { resolve } = nodePath,
  repositoryRoot = resolve(import.meta.dirname, ".."),
  arguments_ = process.argv.slice(2),
  fix = arguments_.includes("--fix"),
  explicit = arguments_.filter((argument) => !argument.startsWith("--")),
  stagedMode = arguments_.includes("--staged") && explicit.length === 0,
  {
    assertFilesIncluded,
    assertFormatted,
    assertInstalledTools,
    findMissingFiles,
    isFileMisformatted,
    lintTargets,
    main,
    runWithPreparedFiles,
    setExitCode,
    stagedFixAllowed,
  } = {
    /**
  @param {readonly string[]} files
  @returns {void}
  */
    assertFilesIncluded: (files) => {
      if (files.length === 0) {
        throw exit(0);
      }

      if (explicit.length === 0) {
        return;
      }

      const missing = findMissingFiles(files);

      if (missing.length === 0) {
        return;
      }

      console.error(
        `check-documentation: file not found: ${missing.join(", ")}`,
      );
      throw exit(1);
    },
    /**
  @param {readonly string[]} files
  @param {OxfmtOptions} oxfmtOptions
  @param {Readonly<Record<string, string>>} stagedBlobs
  @returns {Promise<void>}
  */
    assertFormatted: async (files, oxfmtOptions, stagedBlobs) => {
      if (fix) {
        return;
      }

      const checked = await Promise.all(
          files.map(async (file) =>
            isFileMisformatted(file, oxfmtOptions, stagedBlobs),
          ),
        ),
        /** @type {string[]} */
        misformatted = files.filter((file, index) => checked[index]);

      if (misformatted.length > 0) {
        failFormatting(misformatted);
      }
    },
    /**
  @param {Tools} tools
  @returns {void}
  */
    assertInstalledTools: ({ markdownlintCli, oxfmtBin }) => {
      if (!existsSync(oxfmtBin)) {
        console.error(
          "check-documentation: oxfmt is not installed; run pnpm install.",
        );
        throw exit(1);
      }

      if (existsSync(markdownlintCli)) {
        return;
      }

      console.error(
        "check-documentation: markdownlint-cli2 is not installed; run pnpm install.",
      );
      throw exit(1);
    },
    /**
  @param {readonly string[]} files
  @returns {string[]}
  */
    findMissingFiles: (files) =>
      files.filter((file) => !existsSync(resolve(repositoryRoot, file))),
    /**
  @param {string} file
  @param {OxfmtOptions} oxfmtOptions
  @param {Readonly<Record<string, string>>} stagedBlobs
  @returns {Promise<boolean>}
  */
    isFileMisformatted: async (file, oxfmtOptions, stagedBlobs) => {
      const isMisformatted = await fileNeedsFormatting(
        file,
        {
          ...oxfmtOptions,
          stagedBlobs,
        },
        { repositoryRoot, stagedMode },
      );
      return isMisformatted;
    },
    /** @returns {string[]} */
    lintTargets: () => {
      if (explicit.length > 0) {
        return explicit;
      }
      if (stagedMode) {
        return git(
          [
            "diff",
            "--cached",
            "--name-only",
            "--diff-filter=ACMR",
            "-z",
            "--",
            "*.md",
          ],
          repositoryRoot,
        );
      }
      return git(["ls-files", "-z", "--", "*.md"], repositoryRoot);
    },
    main: async () => {
      stagedFixAllowed();
      const files = lintTargets(),
        tools = toolPaths(repositoryRoot);
      assertFilesIncluded(files);
      assertInstalledTools(tools);
      await runWithPreparedFiles(files, tools);
    },
    /**
  @param {readonly string[]} files
  @param {Tools} tools
  @returns {Promise<void>}
  */
    runWithPreparedFiles: async (files, tools) => {
      const oxfmtOptions = prepareOxfmt(files, tools.oxfmtBin, {
          fix,
          repositoryRoot,
        }),
        stagedBlobs = buildStagedBlobs(files, { repositoryRoot, stagedMode });
      await assertFormatted(files, oxfmtOptions, stagedBlobs);
      await lintMarkdown(files, stagedBlobs, {
        fix,
        markdownlintCli: tools.markdownlintCli,
        repositoryRoot,
        stagedMode,
      });
    },
    /**
  @param {number} code
  @returns {void}
  */
    setExitCode: (code) => {
      process.exitCode = code;
    },
    stagedFixAllowed: () => {
      if (!stagedMode || !fix) {
        return;
      }

      console.error(
        "check-documentation: --staged checks the index and cannot apply fixes.",
      );
      throw exit(2);
    },
  };

try {
  await main();
} catch (error) {
  let exitCode = 1,
    hasExitCode = false;
  if (
    typeof error === "object" &&
    error !== null &&
    "exitCode" in error &&
    typeof error.exitCode === "number"
  ) {
    ({ exitCode } = error);
    hasExitCode = true;
  }
  if (!hasExitCode) {
    throw error;
  }
  setExitCode(exitCode);
}
