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
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import nodePath from "node:path";
import oxfmtConfig from "./oxfmt-config.js";

/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly isIgnored: (file: string) => boolean }} OxfmtOptions */
/** @typedef {{ readonly markdownlintCli: string, readonly oxfmtBin: string }} Tools */
/** @typedef {{ readonly blobs: Readonly<Record<string, string>>, readonly isStaged: boolean }} ReadSourceOptions */
/** @typedef {{ readonly getOptions: () => import("oxfmt").FormatConfig, readonly isIgnored: (file: string) => boolean, readonly stagedBlobs: Readonly<Record<string, string>> }} FileNeedsFormattingContext */

const { isOxfmtSupported, readOxfmtConfig } = oxfmtConfig,
  { join, resolve } = nodePath,
  repositoryRoot = resolve(import.meta.dirname, ".."),
  arguments_ = process.argv.slice(2),
  fix = arguments_.includes("--fix"),
  explicit = arguments_.filter((argument) => !argument.startsWith("--")),
  stagedMode = arguments_.includes("--staged") && explicit.length === 0,
  {
    assertFilesIncluded,
    assertFormatted,
    assertInstalledTools,
    buildStagedBlobs,
    errorStatus,
    exit,
    fail,
    failFormatting,
    fileNeedsFormatting,
    git,
    isMarkdownlintCli,
    lintMarkdown,
    lintStagedMarkdown,
    lintTargets,
    lintWorkingMarkdown,
    main,
    prepareOxfmt,
    readSource,
    runWithPreparedFiles,
    setExitCode,
    stagedContents,
    stagedFixAllowed,
    toolPaths,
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

      const missing = files.filter(
        (file) => !existsSync(resolve(repositoryRoot, file)),
      );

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

      /** @type {string[]} */
      const misformatted = [];

      for (const file of files) {
        if (
          await fileNeedsFormatting(file, {
            ...oxfmtOptions,
            stagedBlobs,
          })
        ) {
          misformatted.push(file);
        }
      }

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
  @returns {Record<string, string>}
  */
    buildStagedBlobs: (files) => {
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
  @param {unknown} error
  @returns {number | undefined}
  */
    errorStatus: (error) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof error.status === "number"
      ) {
        return error.status;
      }
      return void 0;
    },
    /** @type {(code: number) => Error & { exitCode: number }} */
    exit: (code) => Object.assign(new Error("exit"), { exitCode: code }),
    /**
  @param {number} code
  @returns {never}
  */
    fail: (code) => {
      console.error(
        "\ncheck-documentation: markdownlint failed. Fix the files by hand, or run " +
          "`pnpm fix:docs` for the automatic fixes, then re-stage.",
      );
      throw exit(code);
    },
    /**
  @param {readonly string[]} files
  @returns {never}
  */
    failFormatting: (files) => {
      console.error("check-documentation: Oxfmt formatting failed for:");
      for (const file of files) {
        console.error(`  ${file}`);
      }
      console.error(
        "\nFix the files by hand, or run `pnpm fix:docs` for tracked files, " +
          "then re-stage.",
      );
      throw exit(1);
    },
    /**
  @param {string} file
  @param {FileNeedsFormattingContext} context
  @returns {Promise<boolean>}
  */
    fileNeedsFormatting: async (
      file,
      { getOptions, isIgnored, stagedBlobs },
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
  @returns {string[]}
  */
    git: (gitArguments) => {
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
  @param {unknown} value
  @returns {value is { readonly main: (options: Readonly<Record<string, unknown>>) => Promise<number> }}
  */
    isMarkdownlintCli: (value) => {
      const isModule =
        typeof value === "object" &&
        value !== null &&
        "main" in value &&
        typeof value.main === "function";
      return isModule;
    },
    /**
  @param {readonly string[]} files
  @param {Readonly<Record<string, string>>} stagedBlobs
  @param {string} markdownlintCli
  @returns {Promise<void>}
  */
    lintMarkdown: async (files, stagedBlobs, markdownlintCli) => {
      if (stagedMode) {
        await lintStagedMarkdown(stagedBlobs);
        return;
      }

      lintWorkingMarkdown(files, markdownlintCli);
    },
    /**
  @param {Readonly<Record<string, string>>} stagedBlobs
  @returns {Promise<void>}
  */
    lintStagedMarkdown: async (stagedBlobs) => {
      const markdownlintModule = /** @type {unknown} */ (
        await import("markdownlint-cli2")
      );
      if (!isMarkdownlintCli(markdownlintModule)) {
        throw new Error("markdownlint-cli2 did not export main.");
      }
      {
        const contents = stagedContents(stagedBlobs),
          code = await markdownlintModule.main({
            directory: repositoryRoot,
            logError: console.error,
            logMessage: console.log,
            nonFileContents: contents,
            optionsDefault: { noProgress: true },
          });
        if (code !== 0) {
          fail(code);
        }
        throw exit(0);
      }
    },
    /** @returns {string[]} */
    lintTargets: () => {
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
    },
    /**
  @param {readonly string[]} files
  @param {string} markdownlintCli
  @returns {void}
  */
    lintWorkingMarkdown: (files, markdownlintCli) => {
      let cliArguments = files;
      if (fix) {
        cliArguments = ["--fix", ...files];
      }
      try {
        execFileSync(process.execPath, [markdownlintCli, ...cliArguments], {
          cwd: repositoryRoot,
          stdio: "inherit",
        });
      } catch (error) {
        const status = errorStatus(error);
        if (fix) {
          throw exit(status ?? 1);
        }
        fail(status ?? 1);
      }
    },
    main: async () => {
      stagedFixAllowed();
      const files = lintTargets(),
        tools = toolPaths();
      assertFilesIncluded(files);
      assertInstalledTools(tools);
      await runWithPreparedFiles(files, tools);
    },
    /**
  @param {readonly string[]} files
  @param {string} oxfmtBin
  @returns {OxfmtOptions}
  */
    prepareOxfmt: (files, oxfmtBin) => {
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
  @param {readonly string[]} files
  @param {Tools} tools
  @returns {Promise<void>}
  */
    runWithPreparedFiles: async (files, tools) => {
      const oxfmtOptions = prepareOxfmt(files, tools.oxfmtBin),
        stagedBlobs = buildStagedBlobs(files);
      await assertFormatted(files, oxfmtOptions, stagedBlobs);
      await lintMarkdown(files, stagedBlobs, tools.markdownlintCli);
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: (code) => {
      process.exitCode = code;
    },
    /**
  @param {Readonly<Record<string, string>>} stagedBlobs
  @returns {Record<string, string>}
  */
    stagedContents: (stagedBlobs) => {
      const contents = /** @type {Record<string, string>} */ ({});

      for (const [file, source] of Object.entries(stagedBlobs)) {
        // Keys are absolute and POSIX-style so markdownlint-cli2 prints the
        // Repo-relative path and resolves each file under the repo root.
        contents[resolve(repositoryRoot, file).replaceAll("\\", "/")] = source;
      }

      return contents;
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
    /** @returns {Tools} */
    toolPaths: () => {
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
    exitCode = error.exitCode;
    hasExitCode = true;
  }
  if (!hasExitCode) {
    throw error;
  }
  setExitCode(exitCode);
}
