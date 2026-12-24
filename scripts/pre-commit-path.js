// Resolve commands, tools, and executables on PATH for commit gates.
import { accessSync, constants, statSync } from "node:fs";
import gates from "./gates.js";
import nodePath from "node:path";
import { spawnSync } from "node:child_process";

/** @typedef {import("./gates.js").GateDep} GateDep */
/** @typedef {{ readonly error?: Readonly<Error>, readonly status?: number, readonly stdout?: string, readonly stderr?: string }} SpawnResult */
/** @typedef {import("node:child_process").IOType | readonly (import("node:child_process").IOType | null | undefined)[]} SpawnStdio */
/** @typedef {{ readonly cwd?: string, readonly env?: Readonly<NodeJS.ProcessEnv>, readonly encoding?: "utf8", readonly stdio?: SpawnStdio }} SpawnOptions */
/** @typedef {(command: string, args: readonly string[], options: SpawnOptions) => SpawnResult} SpawnFn */
/** @typedef {{ readonly env: Readonly<NodeJS.ProcessEnv>, readonly platform: NodeJS.Platform, readonly root: string, readonly spawn: SpawnFn }} Context */
/** @typedef {{ readonly error: (line: string) => void, readonly log: (line: string) => void }} Output */

const { PATH_TOOLS } = gates,
  { join } = nodePath,
  {
    defaultSpawn,
    hasExecuteAccess,
    hasPnpm,
    isCommandInDirectory,
    isCommandOnPath,
    isDependencyAvailable,
    isExecutable,
    isRegularFile,
    normalizeStdio,
    pathEntry,
    pathExtensions,
    pathSeparator,
  } = {
    /**
    @param {string} command
    @param {readonly string[]} arguments_
    @param {SpawnOptions} options
    @returns {SpawnResult}
    */
    defaultSpawn: (command, arguments_, options) => {
      /** @type {import("node:child_process").SpawnSyncOptionsWithStringEncoding} */
      const spawnOptions = {
        cwd: options.cwd,
        encoding: "utf8",
        stdio: normalizeStdio(options.stdio),
      };
      if (options.env !== undefined) {
        spawnOptions.env = { ...options.env };
      }
      {
        const result = spawnSync(command, [...arguments_], spawnOptions);
        return {
          error: result.error,
          status: result.status ?? undefined,
          stderr: result.stderr,
          stdout: result.stdout,
        };
      }
    },
    /**
    @param {string} file
    @returns {boolean}
    */
    hasExecuteAccess: (file) => {
      try {
        accessSync(file, constants.X_OK);
      } catch {
        return false;
      }
      return true;
    },
    /**
    @param {Context} context
    @param {Output} output
    @returns {boolean}
    */
    hasPnpm: (context, output) => {
      if (isCommandOnPath("pnpm", context)) {
        return true;
      }
      output.error(
        "pre-commit: pnpm is not on PATH; cannot run the commit gates.",
      );
      return false;
    },
    /**
    @param {string} directory
    @param {readonly string[]} names
    @param {NodeJS.Platform} platform
    @returns {boolean}
    */
    isCommandInDirectory: (directory, names, platform) => {
      for (const name of names) {
        if (isExecutable(join(directory, name), platform)) {
          return true;
        }
      }
      return false;
    },
    /**
    @param {string} command
    @param {{ readonly env?: Readonly<NodeJS.ProcessEnv>, readonly platform?: NodeJS.Platform }} [options]
    @returns {boolean}
    */
    isCommandOnPath: (
      command,
      { env: environment = process.env, platform = process.platform } = {},
    ) => {
      const value =
          environment.PATH ?? environment.Path ?? environment.path ?? "",
        separator = pathSeparator(platform),
        extensions = pathExtensions(environment, platform),
        names = [
          command,
          ...extensions.map((extension) => `${command}${extension}`),
        ];
      return value
        .split(separator)
        .some((entry) =>
          isCommandInDirectory(pathEntry(entry), names, platform),
        );
    },
    /**
    @param {GateDep} dependency
    @param {Context} context
    @returns {boolean}
    */
    isDependencyAvailable: (dependency, context) => {
      if (dependency.tool === "node_modules") {
        const dependencyPath = dependency.path;
        if (dependencyPath === undefined) {
          return false;
        }
        return (
          statSync(join(context.root, dependencyPath), {
            throwIfNoEntry: false,
          })?.isDirectory() === true
        );
      }
      if (PATH_TOOLS.has(dependency.tool)) {
        return isCommandOnPath(dependency.tool, context);
      }
      throw new Error(`unknown gate dependency tool: ${dependency.tool}`);
    },
    /**
    @param {string} file
    @param {NodeJS.Platform} platform
    @returns {boolean}
    */
    isExecutable: (file, platform) => {
      if (!isRegularFile(file)) {
        return false;
      }
      if (platform !== "win32") {
        return hasExecuteAccess(file);
      }
      return true;
    },
    /**
    @param {string} file
    @returns {boolean}
    */
    isRegularFile: (file) => {
      try {
        const fileStats = statSync(file);
        return fileStats.isFile();
      } catch {
        return false;
      }
    },
    /**
    @param {SpawnStdio | undefined} stdio
    @returns {import("node:child_process").StdioOptions}
    */
    normalizeStdio: (stdio) => {
      if (stdio === undefined) {
        return "inherit";
      }
      if (typeof stdio === "string") {
        return stdio;
      }
      return [...stdio];
    },
    /**
    @param {string} entry
    @returns {string}
    */
    pathEntry: (entry) => {
      if (entry === "") {
        return ".";
      }
      return entry;
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {NodeJS.Platform} platform
    @returns {string[]}
    */
    pathExtensions: (environment, platform) => {
      if (platform !== "win32") {
        return [];
      }
      return (environment.PATHEXT ?? ".COM;.EXE;.BAT;.CMD")
        .split(";")
        .filter(Boolean);
    },
    /**
    @param {NodeJS.Platform} platform
    @returns {string}
    */
    pathSeparator: (platform) => {
      if (platform === "win32") {
        return ";";
      }
      return ":";
    },
  },
  moduleExports = {
    defaultSpawn,
    hasExecuteAccess,
    hasPnpm,
    isCommandOnPath,
    isDependencyAvailable,
    isExecutable,
    isRegularFile,
    normalizeStdio,
    pathEntry,
    pathExtensions,
    pathSeparator,
  };

export default moduleExports;
