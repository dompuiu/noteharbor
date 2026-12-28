// Shared gate manifest types, tool kinds, and path triggers.
const { nodeModules } = {
    /**
    @param {string} message
    @param {string} [path]
    @returns {GateDep}
    */
    nodeModules: (message, path = "node_modules") => {
      const returnValue = {
        missing: { install: "pnpm install", message },
        path,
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
    "apps/editor/ui-solid/package.json",
    "pnpm-lock.yaml",
    ".oxlintrc.json",
    "knip.json",
    "scripts/dependency-cruiser.js",
    "scripts/dependency-cruiser-rules.js",
    "scripts/dependency-cruiser-solid.js",
    "apps/editor/ui-react/tsconfig.json",
    "apps/editor/ui-solid/tsconfig.json",
    "apps/editor/ui-solid/vite.config.ts",
  ],
  UI_DEPS = [
    nodeModules(
      "UI dependencies are not installed; cannot run the UI gate.",
      "apps/editor/ui-react/node_modules",
    ),
    nodeModules(
      "UI dependencies are not installed; cannot run the UI gate.",
      "apps/editor/ui-solid/node_modules",
    ),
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
  moduleExports = {
    CARGO_DEPS,
    DART_PATHS,
    FLUTTER_DEPS,
    PATH_TOOLS,
    RUST_BANNER,
    RUST_PATHS,
    SCRIPTS_BANNER,
    SCRIPTS_DEPS,
    SCRIPTS_PATHS,
    TOOL_KINDS,
    UI_BANNER,
    UI_DEPS,
    UI_PATHS,
    VIEWER_BANNER,
    nodeModules,
  };

export default moduleExports;
