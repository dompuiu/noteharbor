// Check Markdown formatting with Oxfmt and lint it with the repo's
// Markdownlint configuration.
//
// `pnpm lint:docs` checks every tracked Markdown file. `--staged` checks the
// Markdown blobs in the index, which is what the pre-commit hook checks, so an
// Unstaged edit cannot hide a staged problem. `pnpm fix:docs` formats tracked
// Files with Oxfmt and then applies markdownlint's automatic fixes, leaving
// Both unstaged; the hook never passes --fix, so a commit cannot rewrite the
// Working tree.
// `node scripts/check-docs.js <file>...` checks just those files on disk.
import { existsSync, readFileSync } from "node:fs";
import { isOxfmtSupported, readOxfmtConfig } from "./oxfmt-config.js";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const repoRoot = resolve(import.meta.dirname, ".."),
  args = process.argv.slice(2),
  fix = args.includes("--fix"),
  explicit = args.filter((arg) => !arg.startsWith("--")),
  stagedMode = args.includes("--staged") && explicit.length === 0;

{
  if (stagedMode && fix) {
    console.error(
      "check-docs: --staged checks the index and cannot apply fixes.",
    );
    process.exit(2);
  }

  /**
   * @param {string[]} args
   * @returns {string[]}
   */
  function git(args) {
    return execFileSync("git", args, {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\0")
      .filter(Boolean);
  }

  function lintTargets() {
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
  }

  /**
   * @param {number} code
   * @returns {never}
   */
  function fail(code) {
    console.error(
      "\ncheck-docs: markdownlint failed. Fix the files by hand, or run " +
        "`pnpm fix:docs` for the automatic fixes, then re-stage.",
    );
    process.exit(code);
  }

  /**
   * @param {string[]} files
   * @returns {never}
   */
  function failFormatting(files) {
    console.error("check-docs: Oxfmt formatting failed for:");
    for (const file of files) {
      console.error(`  ${file}`);
    }
    console.error(
      "\nFix the files by hand, or run `pnpm fix:docs` for tracked files, " +
        "then re-stage.",
    );
    process.exit(1);
  }

  const files = lintTargets();
  if (files.length === 0) {
    process.exit(0);
  }

  if (explicit.length > 0) {
    const missing = files.filter(
      (file) => !existsSync(resolve(repoRoot, file)),
    );
    if (missing.length > 0) {
      console.error(`check-docs: file not found: ${missing.join(", ")}`);
      process.exit(1);
    }
  }

  {
    const oxfmtBin = join(repoRoot, "node_modules", "oxfmt", "bin", "oxfmt");
    if (!existsSync(oxfmtBin)) {
      console.error("check-docs: oxfmt is not installed; run pnpm install.");
      process.exit(1);
    }

    {
      const { options, isIgnored } = readOxfmtConfig(repoRoot);

      if (fix) {
        const targets = files.filter(
          (file) => isOxfmtSupported(file) && !isIgnored(file),
        );
        if (targets.length > 0) {
          execFileSync(process.execPath, [oxfmtBin, "--write", ...targets], {
            cwd: repoRoot,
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
                cwd: repoRoot,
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
            const path = resolve(repoRoot, file),
              source = stagedMode
                ? stagedBlobs.get(file)
                : readFileSync(path, "utf8"),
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
          const packageDir = join(
              repoRoot,
              "node_modules",
              "markdownlint-cli2",
            ),
            cli = join(packageDir, "markdownlint-cli2-bin.mjs");
          if (!existsSync(cli)) {
            console.error(
              "check-docs: markdownlint-cli2 is not installed; run pnpm install.",
            );
            process.exit(1);
          }

          if (stagedMode) {
            /** @type {Record<string, string>} */
            const contents = {};
            for (const [file, source] of stagedBlobs) {
              // Keys are absolute and POSIX-style so markdownlint-cli2 prints the
              // Repo-relative path and resolves each file under the repo root.
              contents[resolve(repoRoot, file).replaceAll("\\", "/")] = source;
            }
            {
              const { main } = await import("markdownlint-cli2"),
                code = await main({
                  directory: repoRoot,
                  logError: console.error,
                  logMessage: console.log,
                  nonFileContents: contents,
                  optionsDefault: { noProgress: true },
                });
              if (code !== 0) {
                fail(code);
              }
            }
            process.exit(0);
          }

          {
            const cliArgs = fix ? ["--fix", ...files] : files;
            try {
              execFileSync(process.execPath, [cli, ...cliArgs], {
                cwd: repoRoot,
                stdio: "inherit",
              });
            } catch (error) {
              const status = /** @type {{ status?: number | null }} */ (error)
                .status;
              if (fix) {
                process.exit(status ?? 1);
              }
              fail(status ?? 1);
            }
          }
        }
      }
    }
  }
}
