// Gate manifest entries for the Rust, formatting, UI, and viewer gates.
import gateConstants from "./gates-constants.js";

const {
    CARGO_DEPS,
    DART_PATHS,
    FLUTTER_DEPS,
    RUST_BANNER,
    RUST_PATHS,
    UI_BANNER,
    UI_DEPS,
    UI_PATHS,
    VIEWER_BANNER,
    nodeModules,
  } = gateConstants,
  GATES = /** @type {import("./gates-constants.js").Gate[]} */ ([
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
          { label: "Fetch", text: "cargo fetch" },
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
        hints: [
          {
            label: "Fix",
            text: "remove the new suppression and fix the reported lint errors",
          },
          {
            label: "Tighten",
            text: "pnpm run lint:editor:ui:suppressions -- --update",
          },
        ],
        message: "Solid UI lint suppressions grew; nothing was committed.",
      },
      id: "lint:editor:ui:suppressions",
      paths: UI_PATHS,
      script: "lint:editor:ui:suppressions",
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
            text: "move the import or add a commented exception in scripts/dependency-cruiser-rules.js or the app config",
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
  ]);

export default GATES;
