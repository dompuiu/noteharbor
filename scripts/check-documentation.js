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
  stagedMode = arguments_.includes("--staged") && explicit.length === 0;

try {
  if (stagedMode && fix) {
    console.error(
      "check-documentation: --staged checks the index and cannot apply fixes.",
    );
    throw exit(2);
  }

  const functions = {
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
      @param {string[]} arguments_
      @returns {string[]}
      */
      git: function git(arguments_) {
        return execFileSync("git", arguments_, {
          cwd: repositoryRoot,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        })
          .split("\0")
          .filter(Boolean);
      },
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
    },
    { fail, failFormatting, git, lintTargets } = functions,
    files = lintTargets();
  if (files.length === 0) {
    throw exit(0);
  }

  if (explicit.length > 0) {
    const missing = files.filter(
      (file) => !existsSync(resolve(repositoryRoot, file)),
    );
    if (missing.length > 0) {
      console.error(
        `check-documentation: file not found: ${missing.join(", ")}`,
      );
      throw exit(1);
    }
  }

  {
    const oxfmtBin = join(
      repositoryRoot,
      "node_modules",
      "oxfmt",
      "bin",
      "oxfmt",
    );
    if (!existsSync(oxfmtBin)) {
      console.error(
        "check-documentation: oxfmt is not installed; run pnpm install.",
      );
      throw exit(1);
    }

    {
      const { options, isIgnored } = readOxfmtConfig(repositoryRoot);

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

      {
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

        if (!fix) {
          const { format } = await import("oxfmt"),
            misformatted = [];
          for (const file of files) {
            if (!isOxfmtSupported(file) || isIgnored(file)) {
              continue;
            }
            const path = resolve(repositoryRoot, file),
              source = readSource(file, path, {
                blobs: stagedBlobs,
                isStaged: stagedMode,
              }),
              result = await format(path, source, options);
            if (result.errors.length > 0 || result.code !== source) {
              misformatted.push(file);
            }
          }
          if (misformatted.length > 0) {
            failFormatting(misformatted);
          }
        }

        {
          const packageDirectory = join(
              repositoryRoot,
              "node_modules",
              "markdownlint-cli2",
            ),
            cli = join(packageDirectory, "markdownlint-cli2-bin.mjs");
          if (!existsSync(cli)) {
            console.error(
              "check-documentation: markdownlint-cli2 is not installed; run pnpm install.",
            );
            throw exit(1);
          }

          if (stagedMode) {
            /** @type {Record<string, string>} */
            const contents = {};
            for (const [file, source] of stagedBlobs) {
              // Keys are absolute and POSIX-style so markdownlint-cli2 prints the
              // Repo-relative path and resolves each file under the repo root.
              contents[resolve(repositoryRoot, file).replaceAll("\\", "/")] =
                source;
            }
            {
              const markdownlint =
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
            }
            throw exit(0);
          }

          {
            let cliArguments = files;
            if (fix) {
              cliArguments = ["--fix", ...files];
            }
            try {
              execFileSync(process.execPath, [cli, ...cliArguments], {
                cwd: repositoryRoot,
                stdio: "inherit",
              });
            } catch (error) {
              const status = /** @type {{ status?: number | null }} */ (error)
                .status;
              if (fix) {
                throw exit(status ?? 1);
              }
              fail(status ?? 1);
            }
          }
        }
      }
    }
  }
} catch (error) {
  const signal = /** @type {{ exitCode?: number }} */ (error);
  if (typeof signal.exitCode !== "number") {
    throw error;
  }
  setExitCode(signal.exitCode);
}
