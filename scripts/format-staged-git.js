// Read staged files and write formatted results back to the index.
import { execFileSync } from "node:child_process";
import nodePath from "node:path";
import { writeFileSync } from "node:fs";

/** @typedef {{ readonly error: (message: string) => void, readonly log: (message: string) => void }} Logger */
/** @typedef {{ readonly file: string, readonly formatted: string, readonly path: string }} Write */

const { isAbsolute, relative, resolve, sep } = nodePath,
  { git, hasPartialChanges, repositoryPath, stagedFiles, writeFormattedFiles } =
    {
      /**
    @param {string} root
    @param {readonly string[]} arguments_
    @returns {string[]}
    */
      git: (root, arguments_) => {
        const returnValue = execFileSync("git", [...arguments_], {
          cwd: root,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        })
          .split("\0")
          .filter(Boolean);
        return returnValue;
      },
      /**
    @param {string} root
    @param {readonly string[]} targets
    @param {Logger} log
    @returns {boolean}
    */
      hasPartialChanges: (root, targets, log) => {
        const dirty = new Set(git(root, ["diff", "--name-only", "-z"])),
          partial = targets.filter((file) => dirty.has(file));
        if (partial.length === 0) {
          return false;
        }
        for (const file of partial) {
          log.error(`format-staged: ${file} has unstaged changes.`);
        }
        log.error(
          "format-staged: stage the whole file or stash the edit, then retry.",
        );
        return true;
      },
      /**
    @param {string} root
    @param {string} input
    @returns {string}
    */
      repositoryPath: (root, input) => {
        const path = resolve(input),
          related = relative(root, path);
        if (
          related === "" ||
          related === ".." ||
          related.startsWith(`..${sep}`) ||
          isAbsolute(related)
        ) {
          throw new Error(`${input} is outside ${root}`);
        }
        return related.split(sep).join("/");
      },
      /**
    @param {string} root
    @returns {string[]}
    */
      stagedFiles: (root) => {
        const returnValue = git(root, [
          "diff",
          "--cached",
          "--name-only",
          "--diff-filter=ACMR",
          "-z",
        ]);
        return returnValue;
      },
      /**
    @param {string} root
    @param {readonly Write[]} writes
    @param {boolean} isUseIndex
    @returns {void}
    */
      writeFormattedFiles: (root, writes, isUseIndex) => {
        for (const { path, formatted } of writes) {
          writeFileSync(path, formatted);
        }
        if (isUseIndex && writes.length > 0) {
          git(root, ["add", "--", ...writes.map(({ file }) => file)]);
        }
      },
    },
  moduleExports = {
    git,
    hasPartialChanges,
    repositoryPath,
    stagedFiles,
    writeFormattedFiles,
  };

export default moduleExports;
