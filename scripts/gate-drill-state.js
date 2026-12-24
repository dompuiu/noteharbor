// Save, inspect, validate, and restore gate-drill state in the Git directory.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import gateDrillPaths from "./gate-drill-paths.js";
import nodePath from "node:path";

/** @typedef {import("./gate-drill-model.js").DrillState} DrillState */

const { ROOT } = gateDrillPaths,
  { dirname, join } = nodePath,
  {
    clearState,
    exit,
    git,
    gitDirectory,
    isDrillState,
    readState,
    requireCleanTree,
    requireHooks,
    requireNoState,
    reset,
    restoreFile,
    statePath,
    writeState,
  } = {
    clearState: () => {
      rmSync(statePath(), { force: true });
    },
    /** @type {(code: number) => Error & { exitCode: number }} */
    exit: (code) => Object.assign(new Error("exit"), { exitCode: code }),
    /**
    @param {readonly string[]} arguments_
    @returns {string}
    */
    git: (arguments_) => {
      const output = execFileSync("git", [...arguments_], {
        cwd: ROOT,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();
      return output;
    },
    gitDirectory: () => git(["rev-parse", "--absolute-git-dir"]),
    /**
    @param {unknown} value
    @returns {value is DrillState}
    */
    isDrillState: (value) => {
      const hasFields =
        typeof value === "object" &&
        value !== null &&
        "case" in value &&
        typeof value.case === "string" &&
        "file" in value &&
        typeof value.file === "string" &&
        "head" in value &&
        typeof value.head === "string" &&
        "original" in value &&
        typeof value.original === "string";
      return hasFields;
    },
    /** @returns {DrillState | undefined} */
    readState: () => {
      const path = statePath();
      if (!existsSync(path)) {
        return void 0;
      }
      {
        const parsed = /** @type {unknown} */ (
          JSON.parse(readFileSync(path, "utf8"))
        );
        if (!isDrillState(parsed)) {
          return void 0;
        }
        return {
          case: parsed.case,
          file: parsed.file,
          head: parsed.head,
          original: parsed.original,
        };
      }
    },
    requireCleanTree: () => {
      const dirty = git(["status", "--porcelain", "--untracked-files=no"]);
      if (dirty === "") {
        return;
      }

      console.error(
        "gate-drill: the tree has tracked changes; commit or stash them first.",
      );
      throw exit(1);
    },
    requireHooks: () => {
      let hooks = "";
      try {
        hooks = git(["config", "--get", "core.hooksPath"]);
      } catch {
        hooks = "";
      }
      if (hooks === ".githooks") {
        return;
      }

      console.error(
        "gate-drill: Git is not running the committed hooks; run " +
          "`pnpm install` (or `node scripts/install-hooks.js`) first.",
      );
      throw exit(1);
    },
    requireNoState: () => {
      const state = readState();
      if (!state) {
        return;
      }

      console.error(
        `gate-drill: '${state.case}' is still applied; run ` +
          "`node scripts/gate-drill.js reset` first.",
      );
      throw exit(1);
    },
    reset: () => {
      const state = readState();
      if (!state) {
        console.log("gate-drill: nothing to reset.");
        return;
      }
      restoreFile(state);
      clearState();
      console.log(`gate-drill: restored ${state.file}`);
    },
    /**
    @param {DrillState} state
    @returns {void}
    */
    restoreFile: (state) => {
      if (git(["rev-parse", "HEAD"]) !== state.head) {
        console.error(
          "gate-drill: HEAD moved since the case was applied; restoring the " +
            "bytes only. Drop any drill commit yourself.",
        );
      }
      git(["reset", "-q", "--", state.file]);
      writeFileSync(join(ROOT, state.file), state.original);
    },
    statePath: () => join(gitDirectory(), "gate-drill.json"),
    /**
    @param {DrillState} state
    @returns {void}
    */
    writeState: (state) => {
      mkdirSync(dirname(statePath()), { recursive: true });
      writeFileSync(statePath(), `${JSON.stringify(state, undefined, 2)}\n`);
    },
  },
  moduleExports = {
    clearState,
    exit,
    git,
    gitDirectory,
    readState,
    requireCleanTree,
    requireHooks,
    requireNoState,
    reset,
    restoreFile,
    statePath,
    writeState,
  };

export default moduleExports;
