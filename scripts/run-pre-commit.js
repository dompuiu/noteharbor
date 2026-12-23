// Run the commit gates that match the staged paths.
//
// The manifest lives in scripts/gates.js. This runner asks Git which staged
// Paths match each gate, checks that gate's tools, runs its `package.json` script
// With pnpm, and prints the manifest's failure message and hints on a failure.
// It imports only Node builtins so a Rust-only commit does not need packages
// From node_modules to start the runner.
import { accessSync, constants, realpathSync, statSync } from "node:fs";
import entryPath from "./entry.js";
import gates from "./gates.js";
import nodePath from "node:path";
import { spawnSync } from "node:child_process";

/** @typedef {import("./gates.js").Gate} Gate */
/** @typedef {import("./gates.js").GateDep} GateDep */
/** @typedef {import("./gates.js").GateFailure} GateFailure */
/** @typedef {{ readonly error?: Readonly<Error>, readonly status?: number, readonly stdout?: string, readonly stderr?: string }} SpawnResult */
/** @typedef {import("node:child_process").IOType | readonly (import("node:child_process").IOType | null | undefined)[]} SpawnStdio */
/** @typedef {{ readonly cwd?: string, readonly env?: Readonly<NodeJS.ProcessEnv>, readonly encoding?: "utf8", readonly stdio?: SpawnStdio }} SpawnOptions */
/** @typedef {(command: string, args: readonly string[], options: SpawnOptions) => SpawnResult} SpawnFn */
/** @typedef {{ readonly env: Readonly<NodeJS.ProcessEnv>, readonly platform: NodeJS.Platform, readonly root: string, readonly spawn: SpawnFn }} Context */
/** @typedef {{ readonly error: (line: string) => void, readonly log: (line: string) => void }} Output */
/** @typedef {{ readonly env?: Readonly<NodeJS.ProcessEnv>, readonly output?: Output, readonly platform?: NodeJS.Platform, readonly root?: string, readonly spawn?: SpawnFn }} MainOptions */
/** @typedef {{ readonly banner: () => string, readonly output: Output, readonly setBanner: (banner: string) => void }} RunState */

const { GATES, PATH_TOOLS } = gates,
  { join, resolve } = nodePath,
  ROOT = resolve(import.meta.dirname, ".."),
  {
    defaultSpawn,
    findTriggered,
    hasExecuteAccess,
    hasPnpm,
    isCommandOnPath,
    isDependencyAvailable,
    isExecutable,
    isRegularFile,
    main,
    missingDependency,
    normalizeStdio,
    pathEntry,
    pathExtensions,
    pathSeparator,
    printFailure,
    reportFailure,
    runGate,
    runGateBody,
    runGateScript,
    runGates,
    runProbe,
    runScript,
    setExitCode,
    showBanner,
    stagedPaths,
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
    @param {Context} context
    @param {Output} output
    @returns {Gate[] | undefined}
    */
    findTriggered: (context, output) => {
      try {
        return GATES.filter((gate) => stagedPaths(gate, context).length > 0);
      } catch (error) {
        let message = String(error);
        if (
          typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ) {
          message = error.message;
        }
        output.error(`pre-commit: ${message}`);
        return void 0;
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
      for (const entry of value.split(separator)) {
        const directory = pathEntry(entry);
        for (const name of names) {
          if (isExecutable(join(directory, name), platform)) {
            return true;
          }
        }
      }
      return false;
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
    @param {MainOptions} [options]
    @returns {number}
    */
    main: ({
      root = ROOT,
      env: environment = process.env,
      platform = process.platform,
      spawn = defaultSpawn,
      output = console,
    } = {}) => {
      const context = { env: environment, platform, root, spawn },
        triggered = findTriggered(context, output);
      if (!triggered) {
        return 1;
      }
      if (triggered.length === 0) {
        return 0;
      }
      if (!hasPnpm(context, output)) {
        return 1;
      }
      return runGates(triggered, context, output);
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {Output} output
    @returns {number | undefined}
    */
    missingDependency: (gate, context, output) => {
      const missing = gate.deps.find(
        (dependency) => !isDependencyAvailable(dependency, context),
      );
      if (missing === undefined) {
        return void 0;
      }
      output.error(`pre-commit: ${missing.missing.message}`);
      if (
        missing.missing.install !== undefined &&
        missing.missing.install !== ""
      ) {
        output.error(`  Install: ${missing.missing.install}`);
      }
      if (missing.optional === true) {
        return 0;
      }
      return 1;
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
    /**
    @param {GateFailure} failure
    @param {Output} output
    @returns {void}
    */
    printFailure: (failure, output) => {
      output.error("");
      output.error(`pre-commit: ${failure.message}`);
      const width = Math.max(
        ...failure.hints.map(({ label }) => `${label}:`.length),
      );
      for (const { label, text } of failure.hints) {
        output.error(`  ${`${label}:`.padEnd(width)} ${text}`);
      }
    },
    /**
    @param {SpawnResult} result
    @param {GateFailure} failure
    @param {Output} output
    @returns {number}
    */
    reportFailure: (result, failure, output) => {
      if (result.error !== undefined) {
        output.error(`pre-commit: ${result.error.message}`);
      }
      printFailure(failure, output);
      return 1;
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {RunState} state
    @returns {number}
    */
    runGate: (gate, context, state) => {
      const dependency = missingDependency(gate, context, state.output);
      if (dependency !== undefined) {
        return dependency;
      }
      return runGateBody(gate, context, state);
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {RunState} state
    @returns {number}
    */
    runGateBody: (gate, context, state) => {
      const probe = runProbe(gate, context, state.output);
      if (probe !== undefined) {
        return probe;
      }
      showBanner(gate, state);
      return runGateScript(gate, context, state);
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {RunState} state
    @returns {number}
    */
    runGateScript: (gate, context, state) => {
      const result = runScript(gate, gate.args ?? [], context);
      if (result.status === 0) {
        return 0;
      }
      return reportFailure(result, gate.failure, state.output);
    },
    /**
    @param {readonly Gate[]} triggered
    @param {Context} context
    @param {Output} output
    @returns {number}
    */
    runGates: (triggered, context, output) => {
      let lastBanner = "";
      /** @type {RunState} */
      const state = {
        banner: () => lastBanner,
        output,
        setBanner: (banner) => {
          lastBanner = banner;
        },
      };
      for (const gate of triggered) {
        const result = runGate(gate, context, state);
        if (result !== 0) {
          return result;
        }
      }
      return 0;
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {Output} output
    @returns {number | undefined}
    */
    runProbe: (gate, context, output) => {
      if (gate.probe === undefined) {
        return void 0;
      }
      const probe = runScript(gate, gate.probe.args, context);
      if (probe.status === gate.probe.skipStatus) {
        return 0;
      }
      if (probe.status !== 0) {
        return reportFailure(probe, gate.probe.failure, output);
      }
      return void 0;
    },
    /**
    @param {Gate} gate
    @param {readonly string[]} arguments_
    @param {Context} context
    @returns {SpawnResult}
    */
    runScript: (gate, arguments_, context) => {
      const result = context.spawn(
        "pnpm",
        ["run", "--silent", gate.script, ...arguments_],
        {
          cwd: context.root,
          env: context.env,
          stdio: "inherit",
        },
      );
      return result;
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: (code) => {
      process.exitCode = code;
    },
    /**
    @param {Gate} gate
    @param {RunState} state
    @returns {void}
    */
    showBanner: (gate, state) => {
      if (gate.banner === "" || gate.banner === state.banner()) {
        return;
      }

      state.output.log(`pre-commit: ${gate.banner}`);
      state.setBanner(gate.banner);
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @returns {string[]}
    */
    stagedPaths: (gate, context) => {
      const diffFilter = gate.diffFilter ?? "ACDMR",
        result = context.spawn(
          "git",
          [
            "-c",
            "core.quotepath=false",
            "diff",
            "--cached",
            "--name-only",
            `--diff-filter=${diffFilter}`,
            "-z",
            "--",
            ...gate.paths,
          ],
          {
            cwd: context.root,
            encoding: "utf8",
            env: context.env,
            stdio: ["ignore", "pipe", "pipe"],
          },
        );
      if (result.error !== undefined) {
        throw new Error(result.error.message);
      }
      if (result.status !== 0) {
        const detail = (result.stderr ?? "").trim();
        throw new Error(
          detail || `git diff exited with status ${String(result.status)}`,
        );
      }
      return (result.stdout ?? "").split("\0").filter(Boolean);
    },
  },
  entry = entryPath(process.argv[1]),
  moduleExports = {
    isCommandOnPath,
    main,
  };

if (entry === realpathSync(import.meta.filename)) {
  setExitCode(main());
}

export default moduleExports;
