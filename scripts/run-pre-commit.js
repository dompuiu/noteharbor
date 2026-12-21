#!/usr/bin/env node
// Run the commit gates that match the staged paths.
//
// The manifest lives in scripts/gates.js. This runner asks Git which staged
// Paths match each gate, checks that gate's tools, runs its `package.json` script
// With pnpm, and prints the manifest's failure message and hints on a failure.
// It imports only Node builtins so a Rust-only commit does not need packages
// From node_modules to start the runner.
import { GATES, PATH_TOOLS } from "./gates.js";
import { accessSync, constants, realpathSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

/**
 * @typedef {import("./gates.js").Gate} Gate
 * @typedef {import("./gates.js").GateDep} GateDep
 * @typedef {import("./gates.js").GateFailure} GateFailure
 * @typedef {{ status?: number | null, stdout?: string, stderr?: string, error?: Error }} SpawnResult
 * @typedef {(
 *   command: string,
 *   args: string[],
 *   options: {
 *     cwd?: string,
 *     env?: NodeJS.ProcessEnv,
 *     encoding?: "utf8",
 *     stdio?: import("node:child_process").StdioOptions,
 *   },
 * ) => SpawnResult} SpawnFn
 * @typedef {{
 *   root: string,
 *   env: NodeJS.ProcessEnv,
 *   platform: NodeJS.Platform,
 *   spawn: SpawnFn,
 * }} Context
 * @typedef {{ log: (line: string) => void, error: (line: string) => void }} Output
 * @typedef {{
 *   root?: string,
 *   env?: NodeJS.ProcessEnv,
 *   platform?: NodeJS.Platform,
 *   spawn?: SpawnFn,
 *   output?: Output,
 * }} MainOptions
 */

const ROOT = resolve(import.meta.dirname, ".."),
  entry = process.argv[1] ? realpathSync(process.argv[1]) : "",
  defaultSpawn = /** @type {SpawnFn} */ (spawnSync);

/**
 * @param {string} file
 * @param {NodeJS.Platform} platform
 * @returns {boolean}
 */
function isExecutable(file, platform) {
  try {
    if (!statSync(file).isFile()) {
      return false;
    }
    if (platform !== "win32") {
      accessSync(file, constants.X_OK);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {string} command
 * @param {{ env?: NodeJS.ProcessEnv, platform?: NodeJS.Platform }} [options]
 * @returns {boolean}
 */
function commandOnPath(
  command,
  { env = process.env, platform = process.platform } = {},
) {
  const value = env.PATH ?? env.Path ?? env.path ?? "",
    separator = platform === "win32" ? ";" : ":",
    extensions =
      platform === "win32"
        ? (env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean)
        : [],
    names = [command, ...extensions.map((ext) => `${command}${ext}`)];
  for (const entry of value.split(separator)) {
    const dir = entry === "" ? "." : entry;
    for (const name of names) {
      if (isExecutable(join(dir, name), platform)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * @param {GateDep} dep
 * @param {Context} context
 * @returns {boolean}
 */
function depAvailable(dep, context) {
  if (dep.tool === "node_modules") {
    return (
      statSync(join(context.root, /** @type {string} */ (dep.path)), {
        throwIfNoEntry: false,
      })?.isDirectory() === true
    );
  }
  if (PATH_TOOLS.has(dep.tool)) {
    return commandOnPath(dep.tool, context);
  }
  throw new Error(`unknown gate dependency tool: ${String(dep.tool)}`);
}

/**
 * @param {Gate} gate
 * @param {Context} context
 * @returns {string[]}
 */
function stagedPaths(gate, context) {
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
}

/**
 * @param {Gate} gate
 * @param {string[]} args
 * @param {Context} context
 * @returns {SpawnResult}
 */
function runScript(gate, args, context) {
  return context.spawn("pnpm", ["run", "--silent", gate.script, ...args], {
    cwd: context.root,
    env: context.env,
    stdio: "inherit",
  });
}

/**
 * @param {GateFailure} failure
 * @param {Output} output
 * @returns {void}
 */
function printFailure(failure, output) {
  output.error("");
  output.error(`pre-commit: ${failure.message}`);
  const width = Math.max(
    ...failure.hints.map(({ label }) => `${label}:`.length),
  );
  for (const { label, text } of failure.hints) {
    output.error(`  ${`${label}:`.padEnd(width)} ${text}`);
  }
}

/**
 * @param {SpawnResult} result
 * @param {GateFailure} failure
 * @param {Output} output
 * @returns {number}
 */
function reportFailure(result, failure, output) {
  if (result.error) {
    output.error(`pre-commit: ${result.error.message}`);
  }
  printFailure(failure, output);
  return 1;
}

/**
 * @param {Context} context
 * @param {Output} output
 * @returns {Gate[] | null}
 */
function findTriggered(context, output) {
  try {
    return GATES.filter((gate) => stagedPaths(gate, context).length > 0);
  } catch (error) {
    output.error(`pre-commit: ${/** @type {Error} */ (error).message}`);
    return null;
  }
}

/**
 * @param {Context} context
 * @param {Output} output
 * @returns {boolean}
 */
function requirePnpm(context, output) {
  if (commandOnPath("pnpm", context)) {
    return true;
  }
  output.error("pre-commit: pnpm is not on PATH; cannot run the commit gates.");
  return false;
}

/**
 * @param {Gate} gate
 * @param {Context} context
 * @param {Output} output
 * @returns {number | null}
 */
function missingDependency(gate, context, output) {
  const missing = gate.deps.find((dep) => !depAvailable(dep, context));
  if (!missing) {
    return null;
  }
  output.error(`pre-commit: ${missing.missing.message}`);
  if (missing.missing.install) {
    output.error(`  Install: ${missing.missing.install}`);
  }
  return missing.optional ? 0 : 1;
}

/**
 * @param {Gate} gate
 * @param {Context} context
 * @param {Output} output
 * @returns {number | null}
 */
function runProbe(gate, context, output) {
  if (!gate.probe) {
    return null;
  }
  const probe = runScript(gate, gate.probe.args, context);
  if (probe.status === gate.probe.skipStatus) {
    return 0;
  }
  if (probe.status !== 0) {
    return reportFailure(probe, gate.probe.failure, output);
  }
  return null;
}

/**
 * @param {Gate} gate
 * @param {{ lastBanner: string | null, output: Output }} state
 * @returns {void}
 */
function showBanner(gate, state) {
  if (!gate.banner || gate.banner === state.lastBanner) {
    return;
  }

  state.output.log(`pre-commit: ${gate.banner}`);
  state.lastBanner = gate.banner;
}

/**
 * @param {Gate} gate
 * @param {Context} context
 * @param {{ lastBanner: string | null, output: Output }} state
 * @returns {number}
 */
function runGateScript(gate, context, state) {
  const result = runScript(gate, gate.args ?? [], context);
  return result.status === 0
    ? 0
    : reportFailure(result, gate.failure, state.output);
}

/**
 * @param {Gate} gate
 * @param {Context} context
 * @param {{ lastBanner: string | null, output: Output }} state
 * @returns {number}
 */
function runGateBody(gate, context, state) {
  const probe = runProbe(gate, context, state.output);
  if (probe !== null) {
    return probe;
  }
  showBanner(gate, state);
  return runGateScript(gate, context, state);
}

/**
 * @param {Gate} gate
 * @param {Context} context
 * @param {{ lastBanner: string | null, output: Output }} state
 * @returns {number}
 */
function runGate(gate, context, state) {
  const dep = missingDependency(gate, context, state.output);
  if (dep !== null) {
    return dep;
  }
  return runGateBody(gate, context, state);
}

/**
 * @param {Gate[]} triggered
 * @param {Context} context
 * @param {Output} output
 * @returns {number}
 */
function runGates(triggered, context, output) {
  /** @type {{ lastBanner: string | null, output: Output }} */
  const state = { lastBanner: null, output };
  for (const gate of triggered) {
    const result = runGate(gate, context, state);
    if (result !== 0) {
      return result;
    }
  }
  return 0;
}

/**
 * @param {MainOptions} [options]
 * @returns {number}
 */
function main({
  root = ROOT,
  env = process.env,
  platform = process.platform,
  spawn = defaultSpawn,
  output = console,
} = {}) {
  const context = { env, platform, root, spawn },
    triggered = findTriggered(context, output);
  if (!triggered) {
    return 1;
  }
  if (triggered.length === 0) {
    return 0;
  }
  if (!requirePnpm(context, output)) {
    return 1;
  }
  return runGates(triggered, context, output);
}

if (entry === realpathSync(import.meta.filename)) {
  process.exitCode = main();
}

export { commandOnPath, main };
