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

const functions = {
    /** @type {(code: number) => Error & { exitCode: number }} */
    exit: function exit(code) {
      const error = /** @type {Error & { exitCode: number }} */ (
        new Error("exit")
      );
      error.exitCode = code;
      return error;
    },
    /**
    @param {string} file
    @param {string} path
    @param {{ blobs: Map<string, string>, isStaged: boolean }} options
    @returns {string}
    */
    readSource: function readSource(file, path, { blobs, isStaged }) {
      if (isStaged) {
        return /** @type {string} */ (blobs.get(file));
      }
      return readFileSync(path, "utf8");
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: function setExitCode(code) {
      process.exitCode = code;
    },
  },
  { exit, readSource, setExitCode } = functions,
  { isOxfmtSupported, readOxfmtConfig } = oxfmtConfig,
  { join, resolve } = nodePath,
  repositoryRoot = resolve(import.meta.dirname, ".."),
  arguments_ = process.argv.slice(2),
  fix = arguments_.includes("--fix"),
  explicit = arguments_.filter((argument) => !argument.startsWith("--")),
  stagedMode = arguments_.includes("--staged") && explicit.length === 0,
  helpers = {
    /**
  @param {string[]} files
  @returns {void}
  */
    assertFilesIncluded: function assertFilesIncluded(files) {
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
  @param {string[]} files
  @param {{ isIgnored: (file: string) => boolean, options: import("oxfmt").FormatConfig }} oxfmtOptions
  @param {Map<string, string>} stagedBlobs
  @returns {Promise<void>}
  */
    assertFormatted: async function assertFormatted(
      files,
      oxfmtOptions,
      stagedBlobs,
    ) {
      if (fix) {
        return;
      }

      const { format } = await import("oxfmt"),
        misformatted = [];

      for (const file of files) {
        if (
          await fileNeedsFormatting(file, {
            format,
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
  @param {{ markdownlintCli: string, oxfmtBin: string }} tools
  @returns {void}
  */
    assertInstalledTools: function assertInstalledTools({
      markdownlintCli,
      oxfmtBin,
    }) {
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
  @param {string[]} files
  @returns {Map<string, string>}
  */
    buildStagedBlobs: function buildStagedBlobs(files) {
      const stagedBlobs = new Map();

      if (stagedMode) {
        for (const file of files) {
          stagedBlobs.set(
            file,
            execFileSync("git", ["show", `:${file}`], {
              cwd: repositoryRoot,
              encoding: "utf8",
              stdio: ["ignore", "pipe", "ignore"],
            }),
          );
        }
      }

      return stagedBlobs;
    },
    /**
  @param {number} code
  @returns {never}
  */
    fail: function fail(code) {
      console.error(
        "\ncheck-documentation: markdownlint failed. Fix the files by hand, or run " +
          "`pnpm fix:docs` for the automatic fixes, then re-stage.",
      );
      throw exit(code);
    },
    /**
  @param {string[]} files
  @returns {never}
  */
    failFormatting: function failFormatting(files) {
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
  @param {{
    format: typeof import("oxfmt").format,
    isIgnored: (file: string) => boolean,
    options: import("oxfmt").FormatConfig,
    stagedBlobs: Map<string, string>,
  }} context
  @returns {Promise<boolean>}
  */
    fileNeedsFormatting: async function fileNeedsFormatting(
      file,
      { format, isIgnored, options, stagedBlobs },
    ) {
      if (!isOxfmtSupported(file) || isIgnored(file)) {
        return false;
      }

      const path = resolve(repositoryRoot, file),
        source = readSource(file, path, {
          blobs: stagedBlobs,
          isStaged: stagedMode,
        }),
        result = await format(path, source, options);
      return result.errors.length > 0 || result.code !== source;
    },
    /**
  @param {string[]} gitArguments
  @returns {string[]}
  */
    git: function git(gitArguments) {
      return execFileSync("git", gitArguments, {
        cwd: repositoryRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      })
        .split("\0")
        .filter(Boolean);
    },
    /**
  @param {string[]} files
  @param {Map<string, string>} stagedBlobs
  @param {string} markdownlintCli
  @returns {Promise<void>}
  */
    lintMarkdown: async function lintMarkdown(
      files,
      stagedBlobs,
      markdownlintCli,
    ) {
      if (stagedMode) {
        await lintStagedMarkdown(stagedBlobs);
        return;
      }

      lintWorkingMarkdown(files, markdownlintCli);
    },
    /**
  @param {Map<string, string>} stagedBlobs
  @returns {Promise<void>}
  */
    lintStagedMarkdown: async function lintStagedMarkdown(stagedBlobs) {
      const contents = stagedContents(stagedBlobs),
        markdownlint =
          /** @type {{ main: (options: Record<string, unknown>) => Promise<number> }} */ (
            await import("markdownlint-cli2")
          ),
        code = await markdownlint.main({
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
    },
    /** @returns {string[]} */
    lintTargets: function lintTargets() {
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
  @param {string[]} files
  @param {string} markdownlintCli
  @returns {void}
  */
    lintWorkingMarkdown: function lintWorkingMarkdown(files, markdownlintCli) {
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
        const status = /** @type {{ status?: number | null }} */ (error).status;
        if (fix) {
          throw exit(status ?? 1);
        }
        fail(status ?? 1);
      }
    },
    main: async function main() {
      stagedFixAllowed();
      const files = lintTargets(),
        tools = toolPaths();
      assertFilesIncluded(files);
      assertInstalledTools(tools);
      await runWithPreparedFiles(files, tools);
    },
    /**
  @param {string[]} files
  @param {string} oxfmtBin
  @returns {{ isIgnored: (file: string) => boolean, options: import("oxfmt").FormatConfig }}
  */
    prepareOxfmt: function prepareOxfmt(files, oxfmtBin) {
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

      return { isIgnored, options };
    },
    /**
  @param {string[]} files
  @param {{ markdownlintCli: string, oxfmtBin: string }} tools
  @returns {Promise<void>}
  */
    runWithPreparedFiles: async function runWithPreparedFiles(files, tools) {
      const oxfmtOptions = prepareOxfmt(files, tools.oxfmtBin),
        stagedBlobs = buildStagedBlobs(files);
      await assertFormatted(files, oxfmtOptions, stagedBlobs);
      await lintMarkdown(files, stagedBlobs, tools.markdownlintCli);
    },
    /**
  @param {Map<string, string>} stagedBlobs
  @returns {Record<string, string>}
  */
    stagedContents: function stagedContents(stagedBlobs) {
      const contents = /** @type {Record<string, string>} */ ({});

      for (const [file, source] of stagedBlobs) {
        // Keys are absolute and POSIX-style so markdownlint-cli2 prints the
        // Repo-relative path and resolves each file under the repo root.
        contents[resolve(repositoryRoot, file).replaceAll("\\", "/")] = source;
      }

      return contents;
    },
    stagedFixAllowed: function stagedFixAllowed() {
      if (!stagedMode || !fix) {
        return;
      }

      console.error(
        "check-documentation: --staged checks the index and cannot apply fixes.",
      );
      throw exit(2);
    },
    /** @returns {{ markdownlintCli: string, oxfmtBin: string }} */
    toolPaths: function toolPaths() {
      return {
        markdownlintCli: join(
          repositoryRoot,
          "node_modules",
          "markdownlint-cli2",
          "markdownlint-cli2-bin.mjs",
        ),
        oxfmtBin: join(repositoryRoot, "node_modules", "oxfmt", "bin", "oxfmt"),
      };
    },
  },
  {
    assertFilesIncluded,
    assertFormatted,
    assertInstalledTools,
    buildStagedBlobs,
    fail,
    failFormatting,
    fileNeedsFormatting,
    git,
    lintMarkdown,
    lintStagedMarkdown,
    lintTargets,
    lintWorkingMarkdown,
    main,
    prepareOxfmt,
    runWithPreparedFiles,
    stagedContents,
    stagedFixAllowed,
    toolPaths,
  } = helpers;

try {
  await main();
} catch (error) {
  const signal = /** @type {{ exitCode?: number }} */ (error);
  if (typeof signal.exitCode !== "number") {
    throw error;
  }
  setExitCode(signal.exitCode);
}
