// Shared helpers and Git environment setup for format-staged tests.
//
// Each case builds and inspects its own throwaway repository. Importing this
// Module clears the commit hook's real Git environment before any test runs.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import formatStaged from "../format-staged.js";
import nodePath from "node:path";
import { onTestFinished } from "vitest";
import { tmpdir } from "node:os";

const { run } = formatStaged,
  { join } = nodePath,
  clearGitEnvironment = () => {
    // The commit hook exports the real repository's Git environment. Clear it
    // So every case builds and inspects its own throwaway repository instead.
    for (const key of [
      "GIT_DIR",
      "GIT_WORK_TREE",
      "GIT_INDEX_FILE",
      "GIT_COMMON_DIR",
      "GIT_OBJECT_DIRECTORY",
      "GIT_ALTERNATE_OBJECT_DIRECTORIES",
      "GIT_PREFIX",
    ]) {
      Reflect.deleteProperty(process.env, key);
    }
  },
  {
    checkStaged,
    git,
    index,
    logger,
    makeRepository,
    read,
    repositoryWithFile,
    write,
  } = {
    /**
    @param {string} root
    @returns {Promise<number>}
    */
    checkStaged: async (root) =>
      run({ argv: ["--check-staged"], log: logger(), root }),
    /**
    @param {string} cwd
    @param {readonly string[]} arguments_
    @returns {string}
    */
    git: (cwd, arguments_) => {
      const output = execFileSync("git", [...arguments_], {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      return output;
    },
    /**
    @param {string} directory
    @param {string} file
    @returns {string}
    */
    index: (directory, file) => git(directory, ["show", `:${file}`]),
    /** @returns {{   lines: string[],   log: (line: string) => number,   error: (line: string) => number, }} */
    logger: () => {
      const lines = /** @type {string[]} */ ([]);
      return {
        error: (line) => {
          lines.push(line);
          return lines.length;
        },
        lines,
        log: (line) => {
          lines.push(line);
          return lines.length;
        },
      };
    },
    makeRepository: () => {
      const directory = mkdtempSync(join(tmpdir(), "format-staged-"));
      onTestFinished(() => {
        rmSync(directory, { force: true, recursive: true });
      });
      git(directory, ["init", "-q"]);
      git(directory, ["config", "user.email", "format-staged@example.com"]);
      git(directory, ["config", "user.name", "format staged"]);
      write(directory, ".oxfmtrc.json", "{}\n");
      return directory;
    },
    /**
    @param {string} directory
    @param {string} file
    @returns {string}
    */
    read: (directory, file) => readFileSync(join(directory, file), "utf8"),
    /**
    @param {string} file
    @param {string} content
    @returns {string}
    */
    repositoryWithFile: (file, content) => {
      const directory = makeRepository();
      write(directory, file, content);
      git(directory, ["add", file]);
      return directory;
    },
    /**
    @param {string} directory
    @param {string} file
    @param {string} content
    @returns {void}
    */
    write: (directory, file, content) => {
      writeFileSync(join(directory, file), content);
    },
  },
  moduleExports = {
    checkStaged,
    clearGitEnvironment,
    git,
    index,
    logger,
    makeRepository,
    read,
    repositoryWithFile,
    write,
  };

export default moduleExports;
