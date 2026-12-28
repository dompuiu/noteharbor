// Gate manifest entries for the scripts, Markdown, CSS, and duplication gates.
import gateConstants from "./gates-constants.js";

const { SCRIPTS_BANNER, SCRIPTS_DEPS, SCRIPTS_PATHS, nodeModules } =
    gateConstants,
  GATES = /** @type {import("./gates-constants.js").Gate[]} */ ([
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
        "apps/editor/ui-solid/src/**",
        "apps/viewer/flutter/lib/**",
      ],
      script: "lint:dup",
    },
  ]);

export default GATES;
