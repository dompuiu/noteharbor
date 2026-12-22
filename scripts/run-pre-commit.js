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
/** @typedef {{ status?: number, stdout?: string, stderr?: string, error?: Error }} SpawnResult */
/** @typedef {(   command: string,   args: string[],   options: {     cwd?: string,     env?: NodeJS.ProcessEnv,     encoding?: "utf8",     stdio?: import("node:child_process").StdioOptions,   }, ) => SpawnResult} SpawnFn */
/** @typedef {{   root: string,   env: NodeJS.ProcessEnv,   platform: NodeJS.Platform,   spawn: SpawnFn, }} Context */
/** @typedef {{ log: (line: string) => void, error: (line: string) => void }} Output */
/** @typedef {{   root?: string,   env?: NodeJS.ProcessEnv,   platform?: NodeJS.Platform,   spawn?: SpawnFn,   output?: Output, }} MainOptions */

const functions = {
    /**
    @param {Context} context
    @param {Output} output
    @returns {Gate[] | undefined}
    */
    findTriggered: function findTriggered(context, output) {
      try {
        return GATES.filter((gate) => stagedPaths(gate, context).length > 0);
      } catch (error) {
        output.error(`pre-commit: ${/** @type {Error} */ (error).message}`);
        return;
      }
    },
    /**
    @param {string} file
    @returns {boolean}
    */
    hasExecuteAccess: function hasExecuteAccess(file) {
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
    hasPnpm: function hasPnpm(context, output) {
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
    @param {{ env?: NodeJS.ProcessEnv, platform?: NodeJS.Platform }} [options]
    @returns {boolean}
    */
    isCommandOnPath: function isCommandOnPath(
      command,
      { env: environment = process.env, platform = process.platform } = {},
    ) {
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
    isDependencyAvailable: function isDependencyAvailable(dependency, context) {
      if (dependency.tool === "node_modules") {
        return (
          statSync(
            join(context.root, /** @type {string} */ (dependency.path)),
            {
              throwIfNoEntry: false,
            },
          )?.isDirectory() === true
        );
      }
      if (PATH_TOOLS.has(dependency.tool)) {
        return isCommandOnPath(dependency.tool, context);
      }
      throw new Error(
        `unknown gate dependency tool: ${String(dependency.tool)}`,
      );
    },
    /**
    @param {string} file
    @param {NodeJS.Platform} platform
    @returns {boolean}
    */
    isExecutable: function isExecutable(file, platform) {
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
    isRegularFile: function isRegularFile(file) {
      let fileStats;
      try {
        fileStats = statSync(file);
      } catch {
        return false;
      }
      return fileStats.isFile();
    },
    /**
    @param {MainOptions} [options]
    @returns {number}
    */
    main: function main({
      root = ROOT,
      env: environment = process.env,
      platform = process.platform,
      spawn = defaultSpawn,
      output = console,
    } = {}) {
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
    missingDependency: function missingDependency(gate, context, output) {
      const missing = gate.deps.find(
        (dependency) => !isDependencyAvailable(dependency, context),
      );
      if (!missing) {
        return;
      }
      output.error(`pre-commit: ${missing.missing.message}`);
      if (missing.missing.install) {
        output.error(`  Install: ${missing.missing.install}`);
      }
      if (missing.optional) {
        return 0;
      }
      return 1;
    },
    /**
    @param {string} entry
    @returns {string}
    */
    pathEntry: function pathEntry(entry) {
      if (entry === "") {
        return ".";
      }
      return entry;
    },
    /**
    @param {NodeJS.ProcessEnv} environment
    @param {NodeJS.Platform} platform
    @returns {string[]}
    */
    pathExtensions: function pathExtensions(environment, platform) {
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
    pathSeparator: function pathSeparator(platform) {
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
    printFailure: function printFailure(failure, output) {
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
    reportFailure: function reportFailure(result, failure, output) {
      if (result.error) {
        output.error(`pre-commit: ${result.error.message}`);
      }
      printFailure(failure, output);
      return 1;
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {{ lastBanner: string | undefined, output: Output }} state
    @returns {number}
    */
    runGate: function runGate(gate, context, state) {
      const dependency = missingDependency(gate, context, state.output);
      if (dependency !== undefined) {
        return dependency;
      }
      return runGateBody(gate, context, state);
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {{ lastBanner: string | undefined, output: Output }} state
    @returns {number}
    */
    runGateBody: function runGateBody(gate, context, state) {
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
    @param {{ lastBanner: string | undefined, output: Output }} state
    @returns {number}
    */
    runGateScript: function runGateScript(gate, context, state) {
      const result = runScript(gate, gate.args ?? [], context);
      if (result.status === 0) {
        return 0;
      }
      return reportFailure(result, gate.failure, state.output);
    },
    /**
    @param {Gate[]} triggered
    @param {Context} context
    @param {Output} output
    @returns {number}
    */
    runGates: function runGates(triggered, context, output) {
      /** @type {{ lastBanner: string | undefined, output: Output }} */
      const state = { lastBanner: undefined, output };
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
    runProbe: function runProbe(gate, context, output) {
      if (!gate.probe) {
        return;
      }
      const probe = runScript(gate, gate.probe.args, context);
      if (probe.status === gate.probe.skipStatus) {
        return 0;
      }
      if (probe.status !== 0) {
        return reportFailure(probe, gate.probe.failure, output);
      }
      return;
    },
    /**
    @param {Gate} gate
    @param {string[]} arguments_
    @param {Context} context
    @returns {SpawnResult}
    */
    runScript: function runScript(gate, arguments_, context) {
      return context.spawn(
        "pnpm",
        ["run", "--silent", gate.script, ...arguments_],
        {
          cwd: context.root,
          env: context.env,
          stdio: "inherit",
        },
      );
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: function setExitCode(code) {
      process.exitCode = code;
    },
    /**
    @param {Gate} gate
    @param {{ lastBanner: string | undefined, output: Output }} state
    @returns {void}
    */
    showBanner: function showBanner(gate, state) {
      if (!gate.banner || gate.banner === state.lastBanner) {
        return;
      }

      state.output.log(`pre-commit: ${gate.banner}`);
      state.lastBanner = gate.banner;
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @returns {string[]}
    */
    stagedPaths: function stagedPaths(gate, context) {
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
      if (result.error) {
        throw result.error;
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
  {
    isCommandOnPath,
    isDependencyAvailable,
    findTriggered,
    hasExecuteAccess,
    isExecutable,
    isRegularFile,
    main,
    missingDependency,
    pathEntry,
    pathExtensions,
    pathSeparator,
    printFailure,
    reportFailure,
    hasPnpm,
    runGate,
    runGateBody,
    runGateScript,
    runGates,
    runProbe,
    runScript,
    setExitCode,
    showBanner,
    stagedPaths,
  } = functions,
  { GATES, PATH_TOOLS } = gates,
  { join, resolve } = nodePath,
  ROOT = resolve(import.meta.dirname, ".."),
  entry = entryPath(process.argv[1]),
  defaultSpawn = /** @type {SpawnFn} */ (spawnSync),
  moduleExports = {
    isCommandOnPath,
    main,
  };

if (entry === realpathSync(import.meta.filename)) {
  setExitCode(main());
}

export default moduleExports;
