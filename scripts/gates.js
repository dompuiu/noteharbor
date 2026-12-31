// Commit gates driven by staged paths.
//
// Each gate names the Git paths that trigger it, the `package.json` script to
// Run, the tools it needs, and the message and fix hints printed on failure.
// `scripts/run-pre-commit.js` reads this list, and `scripts/tests/gates.test.js`
// Checks that the `package.json` scripts stay covered.
//
// Paths are Git pathspecs, matched by `git diff --cached`. A pathspec without a
// Positive match selects everything except its patterned paths, which is how
// The format gate skips Rust files and Cargo.lock.
import gateConstants from "./gates-constants.js";
import rustUiGates from "./gates-rust-ui.js";
import scriptsDocumentationGates from "./gates-scripts-documentation.js";

/** @typedef {import("./gates-constants.js").GateDep} GateDep */
/** @typedef {import("./gates-constants.js").GateFailure} GateFailure */
/** @typedef {import("./gates-constants.js").GateHint} GateHint */
/** @typedef {import("./gates-constants.js").GateProbe} GateProbe */
/** @typedef {import("./gates-constants.js").Gate} Gate */
/** @typedef {import("./gates-constants.js").MissingTool} MissingTool */
/** @typedef {import("./gates-constants.js").ScriptExemption} ScriptExemption */

const { PATH_TOOLS, TOOL_KINDS } = gateConstants,
  GATES = /** @type {Gate[]} */ ([
    ...rustUiGates,
    ...scriptsDocumentationGates,
  ]),
  // Scripts that match the lint:, test:, or gate: names but are not commit gates.
  // Add a reason for every entry so the inventory test can prove it was on purpose.
  SCRIPT_EXEMPTIONS = /** @type {ScriptExemption[]} */ ([
    {
      reason:
        "manual harness that breaks one gate on demand; the commit hook never runs it",
      script: "gate:drill",
    },
    ...[
      "lint:editor:ui:react:arch",
      "lint:editor:ui:react:dead",
      "lint:editor:ui:react:oxlint",
      "lint:editor:ui:react:tsc",
      "test:editor:ui:react",
      "test:editor:ui:react:cov",
      "test:editor:ui:react:cov:status",
    ].map((script) => {
      const exemption = {
        reason:
          "opt-in React check run only by the explicit check:editor:ui:react command; automatic gates cover Solid",
        script,
      };
      return exemption;
    }),
  ]),
  moduleExports = {
    GATES,
    PATH_TOOLS,
    SCRIPT_EXEMPTIONS,
    TOOL_KINDS,
  };

export default moduleExports;
