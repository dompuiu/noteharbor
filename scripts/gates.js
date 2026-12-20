// Commit gates driven by staged paths.
//
// Each gate names the Git paths that trigger it, the `package.json` script to
// Run, the tools it needs, and the message and fix hints printed on failure.
// `scripts/run-pre-commit.js` reads this list, and `scripts/gates.test.js`
// Checks that the `package.json` scripts stay covered.
//
// Paths are Git pathspecs, matched by `git diff --cached`. A pathspec without a
// Positive match selects everything except its patterned paths, which is how
// The format gate skips Rust files and Cargo.lock.

/**
 * @typedef {{ message: string, install?: string }} MissingTool
 * @typedef {{ tool: string, missing: MissingTool, path?: string, optional?: boolean }} GateDep
 * @typedef {{ label: string, text: string }} GateHint
 * @typedef {{ message: string, hints: GateHint[] }} GateFailure
 * @typedef {{ args: string[], skipStatus: number, failure: GateFailure }} GateProbe
 * @typedef {{
 *   id: string,
 *   paths: string[],
 *   script: string,
 *   deps: GateDep[],
 *   banner: string,
 *   failure: GateFailure,
 *   diffFilter?: string,
 *   args?: string[],
 *   probe?: GateProbe,
 * }} Gate
 * @typedef {{ script: string, reason: string }} ScriptExemption
 */

const PATH_TOOLS = new Set(["cargo", "cargo-deny", "flutter"]),
  TOOL_KINDS = new Set(["node_modules", ...PATH_TOOLS]),
  RUST_PATHS = [
    "*.rs",
    "Cargo.toml",
    "**/Cargo.toml",
    "Cargo.lock",
    "**/Cargo.lock",
    "rustfmt.toml",
    "**/rustfmt.toml",
  ],
  CARGO_DEPS = [
    {
      tool: "cargo",
      missing: {
        message: "cargo is not on PATH; cannot run the Rust gate.",
      },
    },
  ],
  RUST_BANNER =
    "Rust changes staged, running lint:editor:rust and test:editor:rust",
  UI_PATHS = [
    "*.ts",
    "*.tsx",
    "package.json",
    "apps/editor/ui-react/package.json",
    "pnpm-lock.yaml",
    ".oxlintrc.json",
    "knip.json",
    ".dependency-cruiser.cjs",
    "apps/editor/ui-react/tsconfig.json",
  ],
  UI_DEPS = [
    {
      tool: "node_modules",
      path: "apps/editor/ui-react/node_modules",
      missing: {
        message: "UI dependencies are not installed; cannot run the UI gate.",
        install: "pnpm install",
      },
    },
  ],
  UI_BANNER = "UI changes staged, running the UI gates",
  DART_PATHS = ["*.dart"],
  FLUTTER_DEPS = [
    {
      tool: "flutter",
      missing: {
        message: "flutter is not on PATH; cannot run the viewer gate.",
        install: "install Flutter and add its bin directory to PATH",
      },
    },
  ],
  VIEWER_BANNER = "Dart changes staged, running lint:viewer and test:viewer",
  SCRIPTS_PATHS = ["scripts/**"],
  SCRIPTS_DEPS = [
    nodeModules(
      "root dependencies are not installed; cannot run the scripts gate.",
    ),
  ],
  SCRIPTS_BANNER =
    "script changes staged, running lint:scripts and test:scripts",
  GATES = /** @type {Gate[]} */ ([
    {
      id: "lint:editor:rust:deps",
      paths: ["Cargo.lock", "**/Cargo.lock", "deny.toml", "**/deny.toml"],
      script: "lint:editor:rust:deps",
      deps: [
        {
          tool: "cargo-deny",
          missing: {
            message: "cargo-deny is not on PATH; cannot audit the lockfile.",
            install: "cargo binstall cargo-deny   (0.22 or newer)",
          },
        },
      ],
      banner: "Cargo.lock or deny.toml staged, running lint:editor:rust:deps",
      failure: {
        message: "dependency audit failed; nothing was committed.",
        hints: [
          {
            label: "Licence",
            text: "add it to deny.toml with a reason, or drop the crate",
          },
          {
            label: "Advisory",
            text: "cargo update -p <crate>, or ignore it with a reason",
          },
          { label: "Bans/sources", text: "fix the entry in deny.toml" },
          { label: "Database", text: "cargo deny fetch, then rerun" },
          { label: "Rerun", text: "pnpm run lint:editor:rust:deps" },
        ],
      },
    },
    {
      id: "lint:editor:rust",
      paths: RUST_PATHS,
      script: "lint:editor:rust",
      deps: CARGO_DEPS,
      banner: RUST_BANNER,
      failure: {
        message: "Rust lint failed; nothing was committed.",
        hints: [
          { label: "Format", text: "cargo fmt --all" },
          {
            label: "Lint",
            text: "cargo clippy --fix --allow-dirty --workspace --all-targets",
          },
          { label: "Rerun", text: "pnpm run lint:editor:rust" },
        ],
      },
    },
    {
      id: "test:editor:rust",
      paths: RUST_PATHS,
      script: "test:editor:rust",
      deps: CARGO_DEPS,
      banner: RUST_BANNER,
      failure: {
        message: "Rust tests failed; nothing was committed.",
        hints: [{ label: "Rerun", text: "pnpm run test:editor:rust" }],
      },
    },
    {
      id: "format:staged",
      paths: [":!*.rs", ":!Cargo.lock", ":!**/Cargo.lock"],
      diffFilter: "ACMR",
      script: "format:staged",
      deps: [
        nodeModules(
          "node_modules is missing; cannot ask Oxfmt which staged files it formats.",
        ),
      ],
      probe: {
        args: ["--", "--check-staged"],
        skipStatus: 1,
        failure: {
          message: "the Oxfmt file check failed; nothing was committed.",
          hints: [
            {
              label: "Rerun",
              text: "pnpm run format:staged -- --check-staged",
            },
          ],
        },
      },
      banner: "Oxfmt covers a staged file, formatting the staged files",
      failure: {
        message: "staged format failed; nothing was committed.",
        hints: [
          { label: "Syntax", text: "fix the file the message above names" },
          {
            label: "Partial",
            text: "stage the whole file, or stash the unstaged edit",
          },
          { label: "Rerun", text: "pnpm run format:staged" },
        ],
      },
    },
    {
      id: "lint:editor:ui:oxlint",
      paths: UI_PATHS,
      script: "lint:editor:ui:oxlint",
      deps: UI_DEPS,
      banner: UI_BANNER,
      failure: {
        message: "UI oxlint failed; nothing was committed.",
        hints: [{ label: "Rerun", text: "pnpm run lint:editor:ui:oxlint" }],
      },
    },
    {
      id: "lint:editor:ui:tsc",
      paths: UI_PATHS,
      script: "lint:editor:ui:tsc",
      deps: UI_DEPS,
      banner: UI_BANNER,
      failure: {
        message: "UI typecheck failed; nothing was committed.",
        hints: [{ label: "Rerun", text: "pnpm run lint:editor:ui:tsc" }],
      },
    },
    {
      id: "lint:editor:ui:arch",
      paths: UI_PATHS,
      script: "lint:editor:ui:arch",
      deps: UI_DEPS,
      banner: UI_BANNER,
      failure: {
        message: "UI import boundary check failed; nothing was committed.",
        hints: [
          {
            label: "Fix",
            text: "move the import or add a commented exception in .dependency-cruiser.cjs",
          },
          { label: "Rerun", text: "pnpm run lint:editor:ui:arch" },
        ],
      },
    },
    {
      id: "lint:editor:ui:dead",
      paths: UI_PATHS,
      script: "lint:editor:ui:dead",
      deps: UI_DEPS,
      banner: UI_BANNER,
      failure: {
        message: "UI dead-code check failed; nothing was committed.",
        hints: [{ label: "Rerun", text: "pnpm run lint:editor:ui:dead" }],
      },
    },
    {
      id: "test:editor:ui",
      paths: UI_PATHS,
      script: "test:editor:ui",
      deps: UI_DEPS,
      banner: UI_BANNER,
      failure: {
        message: "UI tests failed; nothing was committed.",
        hints: [{ label: "Rerun", text: "pnpm run test:editor:ui" }],
      },
    },
    {
      id: "lint:viewer",
      paths: DART_PATHS,
      script: "lint:viewer",
      deps: FLUTTER_DEPS,
      banner: VIEWER_BANNER,
      failure: {
        message: "Viewer lint failed; nothing was committed.",
        hints: [
          {
            label: "Fix",
            text: "resolve the flutter analyze diagnostics above",
          },
          { label: "Rerun", text: "pnpm run lint:viewer" },
        ],
      },
    },
    {
      id: "test:viewer",
      paths: DART_PATHS,
      script: "test:viewer",
      deps: FLUTTER_DEPS,
      banner: VIEWER_BANNER,
      failure: {
        message: "Viewer tests failed; nothing was committed.",
        hints: [{ label: "Rerun", text: "pnpm run test:viewer" }],
      },
    },
    {
      id: "lint:scripts",
      paths: SCRIPTS_PATHS,
      script: "lint:scripts",
      deps: SCRIPTS_DEPS,
      banner: SCRIPTS_BANNER,
      failure: {
        message: "scripts oxlint failed; nothing was committed.",
        hints: [{ label: "Rerun", text: "pnpm run lint:scripts" }],
      },
    },
    {
      id: "lint:scripts:tsc",
      paths: SCRIPTS_PATHS,
      script: "lint:scripts:tsc",
      deps: SCRIPTS_DEPS,
      banner: SCRIPTS_BANNER,
      failure: {
        message: "scripts typecheck failed; nothing was committed.",
        hints: [{ label: "Rerun", text: "pnpm run lint:scripts:tsc" }],
      },
    },
    {
      id: "test:scripts",
      paths: SCRIPTS_PATHS,
      script: "test:scripts",
      deps: SCRIPTS_DEPS,
      banner: SCRIPTS_BANNER,
      failure: {
        message: "scripts tests failed; nothing was committed.",
        hints: [{ label: "Rerun", text: "pnpm run test:scripts" }],
      },
    },
    {
      id: "lint:docs",
      paths: ["*.md"],
      diffFilter: "ACMR",
      script: "lint:docs",
      args: ["--", "--staged"],
      deps: [
        nodeModules(
          "root dependencies are not installed; cannot run the Markdown gate.",
        ),
      ],
      banner: "Markdown staged, running lint:docs",
      failure: {
        message: "Markdown gate failed; nothing was committed.",
        hints: [
          { label: "Fix", text: "pnpm fix:docs, then re-stage the files" },
          { label: "Rerun", text: "pnpm lint:docs -- --staged" },
        ],
      },
    },
    {
      id: "lint:dup",
      paths: [
        "apps/editor/server-rust/src/**",
        "apps/editor/ui-react/src/**",
        "apps/viewer/flutter/lib/**",
      ],
      script: "lint:dup",
      deps: [
        {
          ...nodeModules(
            "node_modules is missing; skipping the duplication gate for this commit.",
          ),
          // Rust-only commits must still run before pnpm install. UI, Dart, and
          // Other non-Rust source paths fail earlier on their own node_modules
          // Gate, so only the duplication gate can be reached without it.
          optional: true,
        },
      ],
      banner: "Rust, UI, or Dart source staged, running lint:dup",
      failure: {
        message: "Duplication check failed; nothing was committed.",
        hints: [
          {
            label: "Fix",
            text: "remove the duplicate block or mark it with a jscpd:ignore comment",
          },
          { label: "Rerun", text: "pnpm run lint:dup" },
        ],
      },
    },
  ]),
  // Scripts that match the lint:, test:, or gate: names but are not commit gates.
  // Add a reason for every entry so the inventory test can prove it was on purpose.
  SCRIPT_EXEMPTIONS = /** @type {ScriptExemption[]} */ ([
    {
      script: "gate:drill",
      reason:
        "manual harness that breaks one gate on demand; the commit hook never runs it",
    },
  ]);
export { PATH_TOOLS, TOOL_KINDS, GATES, SCRIPT_EXEMPTIONS };

/**
 * @param {string} message
 * @returns {GateDep}
 */
function nodeModules(message) {
  return {
    tool: "node_modules",
    path: "node_modules",
    missing: { message, install: "pnpm install" },
  };
}
