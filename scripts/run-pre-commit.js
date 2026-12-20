#!/usr/bin/env node
// Run the commit gates that match the staged paths.
//
// The manifest lives in scripts/gates.js. This runner asks Git which staged
// paths match each gate, checks that gate's tools, runs its package.json script
// with pnpm, and prints the manifest's failure message and hints on a failure.
// It imports only Node builtins so a Rust-only commit does not need packages
// from node_modules to start the runner.
import { spawnSync } from "node:child_process";
import { accessSync, constants, realpathSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { GATES, PATH_TOOLS } from "./gates.js";

const ROOT = resolve(import.meta.dirname, ".."),
  entry = process.argv[1] ? realpathSync(process.argv[1]) : "";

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

export function commandOnPath(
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

function depAvailable(dep, context) {
  if (dep.tool === "node_modules") {
    return (
      statSync(join(context.root, dep.path), {
        throwIfNoEntry: false,
      })?.isDirectory() === true
    );
  }
  if (PATH_TOOLS.has(dep.tool)) {
    return commandOnPath(dep.tool, context);
  }
  throw new Error(`unknown gate dependency tool: ${String(dep.tool)}`);
}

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
        env: context.env,
        encoding: "utf8",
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

function runScript(gate, args, context) {
  return context.spawn("pnpm", ["run", "--silent", gate.script, ...args], {
    cwd: context.root,
    env: context.env,
    stdio: "inherit",
  });
}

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

function reportFailure(result, failure, output) {
  if (result.error) {
    output.error(`pre-commit: ${result.error.message}`);
  }
  printFailure(failure, output);
  return 1;
}

export function main({
  root = ROOT,
  env = process.env,
  platform = process.platform,
  spawn = spawnSync,
  output = console,
} = {}) {
  const context = { root, env, platform, spawn };
  let triggered;
  try {
    triggered = GATES.filter((gate) => stagedPaths(gate, context).length > 0);
  } catch (error) {
    output.error(`pre-commit: ${error.message}`);
    return 1;
  }
  if (triggered.length === 0) {
    return 0;
  }

  if (!commandOnPath("pnpm", context)) {
    output.error(
      "pre-commit: pnpm is not on PATH; cannot run the commit gates.",
    );
    return 1;
  }

  {
    let lastBanner = null;
    for (const gate of triggered) {
      const missing = gate.deps.find((dep) => !depAvailable(dep, context));
      if (missing) {
        output.error(`pre-commit: ${missing.missing.message}`);
        if (missing.missing.install) {
          output.error(`  Install: ${missing.missing.install}`);
        }
        if (missing.optional) {
          continue;
        }
        return 1;
      }

      if (gate.probe) {
        const probe = runScript(gate, gate.probe.args, context);
        if (probe.status === gate.probe.skipStatus) {
          continue;
        }
        if (probe.status !== 0) {
          return reportFailure(probe, gate.probe.failure, output);
        }
      }

      if (gate.banner && gate.banner !== lastBanner) {
        output.log(`pre-commit: ${gate.banner}`);
        lastBanner = gate.banner;
      }
      {
        const result = runScript(gate, gate.args ?? [], context);
        if (result.status !== 0) {
          return reportFailure(result, gate.failure, output);
        }
      }
    }
  }
  return 0;
}

if (entry === realpathSync(import.meta.filename)) {
  process.exitCode = main();
}
