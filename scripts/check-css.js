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

const { join, resolve } = nodePath,
  repositoryRoot = resolve(import.meta.dirname, ".."),
  configFile = join(repositoryRoot, "scripts", "stylelint-config.js"),
  arguments_ = process.argv.slice(2),
  explicit = arguments_.filter((argument) => !argument.startsWith("--")),
  stagedMode = arguments_.includes("--staged") && explicit.length === 0,
  {
    assertExplicitFilesExist,
    assertStylelintInstalled,
    exit,
    finishLint,
    git,
    gitText,
    hasStylelintErrors,
    lintStaged,
    lintStyles,
    lintTracked,
    reportResults,
    selectCheckedFiles,
    selectFiles,
    setExitCode,
  } = {
    /**
    @param {readonly string[]} files
    @returns {void}
    */
    assertExplicitFilesExist: (files) => {
      if (explicit.length === 0) {
        return;
      }
      const missing = files.filter(
        (file) => !existsSync(resolve(repositoryRoot, file)),
      );
      if (missing.length === 0) {
        return;
      }
      console.error(`check-css: file not found: ${missing.join(", ")}`);
      throw exit(1);
    },
    /** @returns {void} */
    assertStylelintInstalled: () => {
      if (!existsSync(configFile)) {
        console.error(
          "check-css: scripts/stylelint-config.js is missing; cannot lint CSS.",
        );
        throw exit(1);
      }
      if (existsSync(join(repositoryRoot, "node_modules", "stylelint"))) {
        return;
      }
      console.error("check-css: stylelint is not installed; run pnpm install.");
      throw exit(1);
    },
    /** @type {(code: number) => Error & { exitCode: number }} */
    exit: (code) => Object.assign(new Error("exit"), { exitCode: code }),
    /**
    @param {string} report
    @param {boolean} hasErrors
    @returns {never}
    */
    finishLint: (report, hasErrors) => {
      if (report !== "") {
        console.log(report.trimEnd());
      }
      if (hasErrors) {
        console.error("check-css: stylelint failed. Fix the findings above.");
        throw exit(1);
      }
      throw exit(0);
    },
    /**
    @param {string} root
    @param {readonly string[]} arguments_
    @returns {string[]}
    */
    git: (root, arguments_) => {
      const returnValue = gitText(root, arguments_).split("\0").filter(Boolean);
      return returnValue;
    },
    /**
    @param {string} root
    @param {readonly string[]} arguments_
    @returns {string}
    */
    gitText: (root, arguments_) => {
      const output = execFileSync("git", [...arguments_], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
      return output;
    },
    /**
    @param {readonly { readonly errored?: boolean }[]} results
    @returns {boolean}
    */
    hasStylelintErrors: (results) => {
      for (const result of results) {
        if (result.errored === true) {
          return true;
        }
      }
      return false;
    },
    /**
    @param {{ readonly configFile: string, readonly files: readonly string[], readonly root: string }} context
    @returns {Promise<import("stylelint").LintResult[]>}
    */
    lintStaged: async ({ configFile, files, root }) => {
      const stylelintModule = await import("stylelint"),
        stylelint = stylelintModule.default,
        outcomes = await Promise.all(
          files.map(async (file) => {
            const code = gitText(root, ["show", `:${file}`]);
            return stylelint.lint({
              code,
              codeFilename: resolve(root, file),
              configFile,
              cwd: root,
            });
          }),
        ),
        results = [];
      for (const outcome of outcomes) {
        results.push(...outcome.results);
      }
      return results;
    },
    /**
    @param {readonly string[]} files
    @returns {Promise<void>}
    */
    lintStyles: async (files) => {
      const context = { configFile, files, root: repositoryRoot };
      /** @type {import("stylelint").LintResult[]} */
      let results = [];
      if (stagedMode) {
        results = await lintStaged(context);
      } else {
        results = await lintTracked(context);
      }
      await reportResults(() => results);
    },
    /**
    @param {{ readonly configFile: string, readonly files: readonly string[], readonly root: string }} context
    @returns {Promise<import("stylelint").LintResult[]>}
    */
    lintTracked: async ({ configFile, files, root }) => {
      const stylelintModule = await import("stylelint"),
        stylelint = stylelintModule.default,
        { results } = await stylelint.lint({
          configFile,
          cwd: root,
          files: files.map((file) => resolve(root, file)),
        });
      return results;
    },
    /**
    @param {() => import("stylelint").LintResult[]} getResults
    @returns {Promise<void>}
    */
    reportResults: async (getResults) => {
      const results = getResults(),
        stylelintModule = await import("stylelint"),
        formatter = await stylelintModule.default.formatters.string,
        hasErrors = hasStylelintErrors(results),
        report = formatter(results, {
          color: false,
          cwd: repositoryRoot,
          descriptionlessDisables: [],
          errored: hasErrors,
          invalidScopeDisables: [],
          needlessDisables: [],
          report: "",
          reportedDisables: [],
          results,
          ruleMetadata: {},
        });
      finishLint(report, hasErrors);
    },
    /** @returns {string[]} */
    selectCheckedFiles: () => {
      const files = selectFiles({
        explicit,
        root: repositoryRoot,
        stagedMode,
      });
      if (files.length === 0) {
        throw exit(0);
      }
      assertExplicitFilesExist(files);
      assertStylelintInstalled();
      return files;
    },
    /**
    @param {{ readonly explicit: readonly string[], readonly root: string, readonly stagedMode: boolean }} context
    @returns {string[]}
    */
    selectFiles: ({ explicit, root, stagedMode }) => {
      if (explicit.length > 0) {
        return [...explicit];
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
    setExitCode: (code) => {
      process.exitCode = code;
    },
  };

try {
  const files = selectCheckedFiles();

  await lintStyles(files);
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
