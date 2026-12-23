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

const { nodeModules } = {
    /**
    @param {string} message
    @returns {GateDep}
    */
    nodeModules: (message) => {
      const returnValue = {
        missing: { install: "pnpm install", message },
        path: "node_modules",
        tool: "node_modules",
      };
      return returnValue;
    },
  },
  /** @typedef {{ readonly message: string, readonly install?: string }} MissingTool */
  /** @typedef {{ readonly tool: string, readonly missing: MissingTool, readonly path?: string, readonly optional?: boolean }} GateDep */
  /** @typedef {{ readonly label: string, readonly text: string }} GateHint */
  /** @typedef {{ readonly message: string, readonly hints: readonly GateHint[] }} GateFailure */
  /** @typedef {{ readonly args: readonly string[], readonly skipStatus: number, readonly failure: GateFailure }} GateProbe */
  /** @typedef {{ readonly id: string, readonly paths: readonly string[], readonly script: string, readonly deps: readonly GateDep[], readonly banner: string, readonly failure: GateFailure, readonly diffFilter?: string, readonly args?: readonly string[], readonly probe?: GateProbe }} Gate */
  /** @typedef {{ readonly script: string, readonly reason: string }} ScriptExemption */
  PATH_TOOLS = new Set(["cargo", "cargo-deny", "flutter"]),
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
      missing: {
        message: "cargo is not on PATH; cannot run the Rust gate.",
      },
      tool: "cargo",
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
    "scripts/dependency-cruiser.js",
    "apps/editor/ui-react/tsconfig.json",
  ],
  UI_DEPS = [
    {
      missing: {
        install: "pnpm install",
        message: "UI dependencies are not installed; cannot run the UI gate.",
      },
      path: "apps/editor/ui-react/node_modules",
      tool: "node_modules",
    },
  ],
  UI_BANNER = "UI changes staged, running the UI gates",
  DART_PATHS = ["*.dart"],
  FLUTTER_DEPS = [
    {
      missing: {
        install: "install Flutter and add its bin directory to PATH",
        message: "flutter is not on PATH; cannot run the viewer gate.",
      },
      tool: "flutter",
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
      banner: "Cargo.lock or deny.toml staged, running lint:editor:rust:deps",
      deps: [
        {
          missing: {
            install: "cargo binstall cargo-deny   (0.22 or newer)",
            message: "cargo-deny is not on PATH; cannot audit the lockfile.",
          },
          tool: "cargo-deny",
        },
      ],
      failure: {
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
        message: "dependency audit failed; nothing was committed.",
      },
      id: "lint:editor:rust:deps",
      paths: ["Cargo.lock", "**/Cargo.lock", "deny.toml", "**/deny.toml"],
      script: "lint:editor:rust:deps",
    },
    {
      banner: RUST_BANNER,
      deps: CARGO_DEPS,
      failure: {
        hints: [
          { label: "Format", text: "cargo fmt --all" },
          {
            label: "Lint",
            text: "cargo clippy --fix --allow-dirty --workspace --all-targets",
          },
          { label: "Rerun", text: "pnpm run lint:editor:rust" },
        ],
        message: "Rust lint failed; nothing was committed.",
      },
      id: "lint:editor:rust",
      paths: RUST_PATHS,
      script: "lint:editor:rust",
    },
    {
      banner: RUST_BANNER,
      deps: CARGO_DEPS,
      failure: {
        hints: [{ label: "Rerun", text: "pnpm run test:editor:rust" }],
        message: "Rust tests failed; nothing was committed.",
      },
      id: "test:editor:rust",
      paths: RUST_PATHS,
      script: "test:editor:rust",
    },
    {
      banner: "Oxfmt covers a staged file, formatting the staged files",
      deps: [
        nodeModules(
          "node_modules is missing; cannot ask Oxfmt which staged files it formats.",
        ),
      ],
      diffFilter: "ACMR",
      failure: {
        hints: [
          { label: "Syntax", text: "fix the file the message above names" },
          {
            label: "Partial",
            text: "stage the whole file, or stash the unstaged edit",
          },
          { label: "Rerun", text: "pnpm run format:staged" },
        ],
        message: "staged format failed; nothing was committed.",
      },
      id: "format:staged",
      paths: [":!*.rs", ":!Cargo.lock", ":!**/Cargo.lock"],
      probe: {
        args: ["--", "--check-staged"],
        failure: {
          hints: [
            {
              label: "Rerun",
              text: "pnpm run format:staged -- --check-staged",
            },
          ],
          message: "the Oxfmt file check failed; nothing was committed.",
        },
        skipStatus: 1,
      },
      script: "format:staged",
    },
    {
      banner: UI_BANNER,
      deps: UI_DEPS,
      failure: {
        hints: [{ label: "Rerun", text: "pnpm run lint:editor:ui:oxlint" }],
        message: "UI oxlint failed; nothing was committed.",
      },
      id: "lint:editor:ui:oxlint",
      paths: UI_PATHS,
      script: "lint:editor:ui:oxlint",
    },
    {
      banner: UI_BANNER,
      deps: UI_DEPS,
      failure: {
        hints: [{ label: "Rerun", text: "pnpm run lint:editor:ui:tsc" }],
        message: "UI typecheck failed; nothing was committed.",
      },
      id: "lint:editor:ui:tsc",
      paths: UI_PATHS,
      script: "lint:editor:ui:tsc",
    },
    {
      banner: UI_BANNER,
      deps: UI_DEPS,
      failure: {
        hints: [
          {
            label: "Fix",
            text: "move the import or add a commented exception in scripts/dependency-cruiser.js",
          },
          { label: "Rerun", text: "pnpm run lint:editor:ui:arch" },
        ],
        message: "UI import boundary check failed; nothing was committed.",
      },
      id: "lint:editor:ui:arch",
      paths: UI_PATHS,
      script: "lint:editor:ui:arch",
    },
    {
      banner: UI_BANNER,
      deps: UI_DEPS,
      failure: {
        hints: [{ label: "Rerun", text: "pnpm run lint:editor:ui:dead" }],
        message: "UI dead-code check failed; nothing was committed.",
      },
      id: "lint:editor:ui:dead",
      paths: UI_PATHS,
      script: "lint:editor:ui:dead",
    },
    {
      banner: UI_BANNER,
      deps: UI_DEPS,
      failure: {
        hints: [{ label: "Rerun", text: "pnpm run test:editor:ui" }],
        message: "UI tests failed; nothing was committed.",
      },
      id: "test:editor:ui",
      paths: UI_PATHS,
      script: "test:editor:ui",
    },
    {
      banner: VIEWER_BANNER,
      deps: FLUTTER_DEPS,
      failure: {
        hints: [
          {
            label: "Fix",
            text: "resolve the flutter analyze diagnostics above",
          },
          { label: "Rerun", text: "pnpm run lint:viewer" },
        ],
        message: "Viewer lint failed; nothing was committed.",
      },
      id: "lint:viewer",
      paths: DART_PATHS,
      script: "lint:viewer",
    },
    {
      banner: VIEWER_BANNER,
      deps: FLUTTER_DEPS,
      failure: {
        hints: [{ label: "Rerun", text: "pnpm run test:viewer" }],
        message: "Viewer tests failed; nothing was committed.",
      },
      id: "test:viewer",
      paths: DART_PATHS,
      script: "test:viewer",
    },
    {
      banner: SCRIPTS_BANNER,
      deps: SCRIPTS_DEPS,
      failure: {
        hints: [{ label: "Rerun", text: "pnpm run lint:scripts" }],
        message: "scripts oxlint failed; nothing was committed.",
      },
      id: "lint:scripts",
      paths: SCRIPTS_PATHS,
      script: "lint:scripts",
    },
    {
      banner: SCRIPTS_BANNER,
      deps: SCRIPTS_DEPS,
      failure: {
        hints: [{ label: "Rerun", text: "pnpm run lint:scripts:tsc" }],
        message: "scripts typecheck failed; nothing was committed.",
      },
      id: "lint:scripts:tsc",
      paths: SCRIPTS_PATHS,
      script: "lint:scripts:tsc",
    },
    {
      banner: SCRIPTS_BANNER,
      deps: SCRIPTS_DEPS,
      failure: {
        hints: [{ label: "Rerun", text: "pnpm run test:scripts" }],
        message: "scripts tests failed; nothing was committed.",
      },
      id: "test:scripts",
      paths: SCRIPTS_PATHS,
      script: "test:scripts",
    },
    {
      args: ["--", "--staged"],
      banner: "Markdown staged, running lint:docs",
      deps: [
        nodeModules(
          "root dependencies are not installed; cannot run the Markdown gate.",
        ),
      ],
      diffFilter: "ACMR",
      failure: {
        hints: [
          { label: "Fix", text: "pnpm fix:docs, then re-stage the files" },
          { label: "Rerun", text: "pnpm lint:docs -- --staged" },
        ],
        message: "Markdown gate failed; nothing was committed.",
      },
      id: "lint:docs",
      paths: ["*.md"],
      script: "lint:docs",
    },
    {
      args: ["--", "--staged"],
      banner: "CSS staged, running lint:css",
      deps: [
        nodeModules(
          "root dependencies are not installed; cannot run the CSS gate.",
        ),
      ],
      diffFilter: "ACMR",
      failure: {
        hints: [
          {
            label: "Fix",
            text: "fix the Stylelint findings above and re-stage the files",
          },
          { label: "Rerun", text: "pnpm lint:css -- --staged" },
        ],
        message: "CSS lint failed; nothing was committed.",
      },
      id: "lint:css",
      paths: ["*.css"],
      script: "lint:css",
    },
    {
      banner: "Rust, UI, or Dart source staged, running lint:dup",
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
      failure: {
        hints: [
          {
            label: "Fix",
            text: "remove the duplicate block or mark it with a jscpd:ignore comment",
          },
          { label: "Rerun", text: "pnpm run lint:dup" },
        ],
        message: "Duplication check failed; nothing was committed.",
      },
      id: "lint:dup",
      paths: [
        "apps/editor/server-rust/src/**",
        "apps/editor/ui-react/src/**",
        "apps/viewer/flutter/lib/**",
      ],
      script: "lint:dup",
    },
  ]),
  // Scripts that match the lint:, test:, or gate: names but are not commit gates.
  // Add a reason for every entry so the inventory test can prove it was on purpose.
  SCRIPT_EXEMPTIONS = /** @type {ScriptExemption[]} */ ([
    {
      reason:
        "manual harness that breaks one gate on demand; the commit hook never runs it",
      script: "gate:drill",
    },
  ]),
  moduleExports = {
    GATES,
    PATH_TOOLS,
    SCRIPT_EXEMPTIONS,
    TOOL_KINDS,
  };

export default moduleExports;
