// Run the commit gates that match the staged paths.
//
// The manifest lives in scripts/gates.js. This runner asks Git which staged
// Paths match each gate, checks that gate's tools, runs its `package.json` script
// With pnpm, and prints the manifest's failure message and hints on a failure.
// It imports only Node builtins so a Rust-only commit does not need packages
// From node_modules to start the runner.
import entryPath from "./entry.js";
import nodePath from "node:path";
import preCommitGates from "./pre-commit-gates.js";
import preCommitPath from "./pre-commit-path.js";
import { realpathSync } from "node:fs";

/** @typedef {import("./pre-commit-gates.js").Output} Output */
/** @typedef {import("./pre-commit-path.js").Context} Context */
/** @typedef {{ readonly env?: Readonly<NodeJS.ProcessEnv>, readonly output?: Output, readonly platform?: NodeJS.Platform, readonly root?: string, readonly spawn?: import("./pre-commit-path.js").SpawnFn }} MainOptions */

const { defaultSpawn, hasPnpm, isCommandOnPath } = preCommitPath,
  { findTriggered, runGates } = preCommitGates,
  { resolve } = nodePath,
  ROOT = resolve(import.meta.dirname, ".."),
  { main, setExitCode } = {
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
    @param {number} code
    @returns {void}
    */
    setExitCode: (code) => {
      process.exitCode = code;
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
