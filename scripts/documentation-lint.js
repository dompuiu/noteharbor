// Run markdownlint on tracked, explicit, or staged Markdown files.
import { execFileSync } from "node:child_process";
import nodePath from "node:path";

const { resolve } = nodePath,
  {
    assertLintSuccess,
    errorStatus,
    exit,
    fail,
    failFormatting,
    isMarkdownlintCli,
    lintMarkdown,
    lintStagedMarkdown,
    lintWorkingMarkdown,
    stagedContents,
  } = {
    /**
    @param {number} code
    @returns {never}
    */
    assertLintSuccess: (code) => {
      if (code !== 0) {
        fail(code);
      }
      throw exit(0);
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
    @param {{ readonly fix: boolean, readonly markdownlintCli: string, readonly repositoryRoot: string, readonly stagedMode: boolean }} context
    @returns {Promise<void>}
    */
    lintMarkdown: async (
      files,
      stagedBlobs,
      { fix, markdownlintCli, repositoryRoot, stagedMode },
    ) => {
      if (stagedMode) {
        await lintStagedMarkdown(stagedBlobs, { repositoryRoot });
        return;
      }

      lintWorkingMarkdown(files, markdownlintCli, { fix, repositoryRoot });
    },
    /**
    @param {Readonly<Record<string, string>>} stagedBlobs
    @param {{ readonly repositoryRoot: string }} context
    @returns {Promise<void>}
    */
    lintStagedMarkdown: async (stagedBlobs, { repositoryRoot }) => {
      const markdownlintModule = /** @type {unknown} */ (
        await import("markdownlint-cli2")
      );
      if (!isMarkdownlintCli(markdownlintModule)) {
        throw new Error("markdownlint-cli2 did not export main.");
      }
      {
        const contents = stagedContents(stagedBlobs, repositoryRoot),
          code = await markdownlintModule.main({
            directory: repositoryRoot,
            logError: console.error,
            logMessage: console.log,
            nonFileContents: contents,
            optionsDefault: { noProgress: true },
          });
        assertLintSuccess(code);
      }
    },
    /**
    @param {readonly string[]} files
    @param {string} markdownlintCli
    @param {{ readonly fix: boolean, readonly repositoryRoot: string }} context
    @returns {void}
    */
    lintWorkingMarkdown: (files, markdownlintCli, { fix, repositoryRoot }) => {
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
    /**
    @param {Readonly<Record<string, string>>} stagedBlobs
    @param {string} repositoryRoot
    @returns {Record<string, string>}
    */
    stagedContents: (stagedBlobs, repositoryRoot) => {
      const contents = /** @type {Record<string, string>} */ ({});

      for (const [file, source] of Object.entries(stagedBlobs)) {
        // Keys are absolute and POSIX-style so markdownlint-cli2 prints the
        // Repo-relative path and resolves each file under the repo root.
        contents[resolve(repositoryRoot, file).replaceAll("\\", "/")] = source;
      }

      return contents;
    },
  },
  moduleExports = {
    errorStatus,
    exit,
    fail,
    failFormatting,
    isMarkdownlintCli,
    lintMarkdown,
    lintStagedMarkdown,
    lintWorkingMarkdown,
    stagedContents,
  };

export default moduleExports;
