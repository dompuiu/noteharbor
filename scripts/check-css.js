// Lint CSS with Stylelint. Oxfmt still formats the stylesheets.
// `scripts/stylelint-config.js` disables the Stylelint rules that overlap
// Oxfmt.
//
// `pnpm lint:css` checks every tracked CSS file.
// `--staged` checks CSS blobs in the index for the pre-commit hook.
// Unstaged edits cannot hide a staged problem.
// `node scripts/check-css.js <file>...` checks just those files on disk.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import nodePath from "node:path";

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
    @param {string} root
    @param {string[]} arguments_
    @returns {string[]}
    */
    git: function git(root, arguments_) {
      return gitText(root, arguments_).split("\0").filter(Boolean);
    },
    /**
    @param {string} root
    @param {string[]} arguments_
    @returns {string}
    */
    gitText: function gitText(root, arguments_) {
      return execFileSync("git", arguments_, {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
    },
    /**
    @param {{ configFile: string, files: string[], root: string, stylelint: import("stylelint").PublicApi }} context
    @returns {Promise<import("stylelint").LintResult[]>}
    */
    lintStaged: async function lintStaged({
      configFile,
      files,
      root,
      stylelint,
    }) {
      const results = [];
      for (const file of files) {
        const code = gitText(root, ["show", `:${file}`]),
          outcome = await stylelint.lint({
            code,
            codeFilename: resolve(root, file),
            configFile,
            cwd: root,
          });
        results.push(...outcome.results);
      }
      return results;
    },
    /**
    @param {{ configFile: string, files: string[], root: string, stylelint: import("stylelint").PublicApi }} context
    @returns {Promise<import("stylelint").LintResult[]>}
    */
    lintTracked: async function lintTracked({
      configFile,
      files,
      root,
      stylelint,
    }) {
      const { results } = await stylelint.lint({
        configFile,
        cwd: root,
        files: files.map((file) => resolve(root, file)),
      });
      return results;
    },
    /**
    @param {{ explicit: string[], root: string, stagedMode: boolean }} context
    @returns {string[]}
    */
    selectFiles: function selectFiles({ explicit, root, stagedMode }) {
      if (explicit.length > 0) {
        return explicit;
      }
      if (stagedMode) {
        return git(root, [
          "diff",
          "--cached",
          "--name-only",
          "--diff-filter=ACMR",
          "-z",
          "--",
          "*.css",
        ]);
      }
      return git(root, ["ls-files", "-z", "--", "*.css"]);
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: function setExitCode(code) {
      process.exitCode = code;
    },
  },
  { exit, git, gitText, selectFiles, setExitCode } = functions,
  { join, resolve } = nodePath,
  repositoryRoot = resolve(import.meta.dirname, ".."),
  configFile = join(repositoryRoot, "scripts", "stylelint-config.js"),
  arguments_ = process.argv.slice(2),
  explicit = arguments_.filter((argument) => !argument.startsWith("--")),
  stagedMode = arguments_.includes("--staged") && explicit.length === 0;

try {
  const files = selectFiles({ explicit, root: repositoryRoot, stagedMode });
  if (files.length === 0) {
    throw exit(0);
  }

  if (explicit.length > 0) {
    const missing = files.filter(
      (file) => !existsSync(resolve(repositoryRoot, file)),
    );
    if (missing.length > 0) {
      console.error(`check-css: file not found: ${missing.join(", ")}`);
      throw exit(1);
    }
  }

  if (!existsSync(configFile)) {
    console.error(
      "check-css: scripts/stylelint-config.js is missing; cannot lint CSS.",
    );
    throw exit(1);
  }

  if (!existsSync(join(repositoryRoot, "node_modules", "stylelint"))) {
    console.error("check-css: stylelint is not installed; run pnpm install.");
    throw exit(1);
  }

  {
    const stylelintModule = await import("stylelint"),
      stylelint = stylelintModule.default,
      context = { configFile, files, root: repositoryRoot, stylelint },
      formatter = await stylelint.formatters.string;

    let results;
    if (stagedMode) {
      results = await functions.lintStaged(context);
    } else {
      results = await functions.lintTracked(context);
    }

    {
      const report = formatter(
        results,
        /** @type {import("stylelint").LinterResult} */ ({
          color: false,
          cwd: repositoryRoot,
        }),
      );

      if (report !== "") {
        console.log(report.trimEnd());
      }
      if (results.some((result) => result.errored)) {
        console.error("check-css: stylelint failed. Fix the findings above.");
        throw exit(1);
      }
      throw exit(0);
    }
  }
} catch (error) {
  const signal = /** @type {{ exitCode?: number }} */ (error);
  if (typeof signal.exitCode !== "number") {
    throw error;
  }
  setExitCode(signal.exitCode);
}
