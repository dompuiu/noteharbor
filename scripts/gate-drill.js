// Break one commit gate on purpose, stage the change, then restore it.
//
// Each case touches a single file so the hook stops at the expected gate
// Instead of tripping an earlier one on the way. Format-only cases expect
// `format:staged` to rewrite the file and let the commit pass.
//
// The original bytes are saved under the Git directory before editing and
// Written back by `reset`, which also unstages only that file. Nothing else in
// The tree is touched, so a worktree keeps unrelated work.
//
// Usage:
//   $ node scripts/gate-drill.js           list the cases
//   $ node scripts/gate-drill.js rust-test apply one case and stage it
//   $ node scripts/gate-drill.js reset     restore the original bytes
//
// The commit fails in most cases. After a drill commit, drop it yourself;
// `reset` restores the original bytes either way.
import entryPath from "./entry.js";
import gateDrillActions from "./gate-drill-actions.js";
import gateDrillCases from "./gate-drill-cases.js";
import gateDrillState from "./gate-drill-state.js";
import { realpathSync } from "node:fs";

const { apply, list, usage } = gateDrillActions,
  { exit, reset } = gateDrillState,
  CASES = gateDrillCases,
  entry = entryPath(process.argv[1]),
  { setExitCode } = {
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: (code) => {
      process.exitCode = code;
    },
  };

if (entry === realpathSync(import.meta.filename)) {
  const run = function run() {
    const arguments_ = process.argv.slice(2);
    if (arguments_.length === 0 || arguments_.includes("--list")) {
      list();
    } else if (arguments_.length > 1) {
      usage();
      throw exit(2);
    } else if (arguments_[0] === "reset") {
      reset();
    } else if (arguments_[0] === "--help" || arguments_[0] === "-h") {
      usage();
    } else {
      apply(arguments_[0]);
    }
  };
  try {
    run();
  } catch (error) {
    let exitCode = 1,
      hasExitCode = false;
    if (
      typeof error === "object" &&
      error !== null &&
      "exitCode" in error &&
      typeof error.exitCode === "number"
    ) {
      ({ exitCode } = error);
      hasExitCode = true;
    }
    if (!hasExitCode) {
      throw error;
    }
    setExitCode(exitCode);
  }
}

export default CASES;
