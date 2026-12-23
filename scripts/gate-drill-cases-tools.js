// Gate-drill cases for the scripts, docs, CSS, format, and duplication gates.
import gateDrillModel from "./gate-drill-model.js";
import gateDrillPaths from "./gate-drill-paths.js";

/** @typedef {import("./gate-drill-model.js").DrillCase} DrillCase */

const {
    AGENTS,
    ALL_NOTES_CSS,
    DEV_SCRIPT,
    DOCS_DEPS,
    MOVES_ADR,
    RUST_TESTS,
    SCCACHE_TEST,
    TAGS_CSS,
  } = gateDrillPaths,
  { duplicateRustTest, replaceFirst } = gateDrillModel,
  CASES = /** @type {DrillCase[]} */ ([
    {
      breaks: "oxlint: typescript/no-floating-promises",
      deps: DOCS_DEPS,
      expect: "pre-commit: scripts oxlint failed",
      file: DEV_SCRIPT,
      gate: "lint:scripts",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          'import { spawn } from "node:child_process";\n',
          'Promise.resolve(1);\nimport { spawn } from "node:child_process";\n',
        );
        return returnValue;
      },
      name: "scripts-lint",
    },
    {
      breaks: "tsc: a number assigned to a string or null",
      deps: DOCS_DEPS,
      expect: "pre-commit: scripts typecheck failed",
      file: DEV_SCRIPT,
      gate: "lint:scripts:tsc",
      mutate: (source) => `${source}apiPort = FORCED_KILL_TIMEOUT_MS;\n`,
      name: "scripts-tsc",
    },
    {
      breaks: "vitest: a wrong expectation in the scripts suite",
      deps: DOCS_DEPS,
      expect: "pre-commit: scripts tests failed",
      file: SCCACHE_TEST,
      gate: "test:scripts",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          '      "sccache",\n      "sccache.exe",',
          '      "gate-drill",\n      "sccache.exe",',
        );
        return returnValue;
      },
      name: "scripts-test",
    },
    {
      breaks: "stylelint: an unknown CSS property",
      deps: DOCS_DEPS,
      expect: "pre-commit: CSS lint failed",
      file: TAGS_CSS,
      gate: "lint:css",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          ".full-span {\n  grid-column: 1 / -1;\n}",
          ".full-span {\n  grid-column: 1 / -1;\n  made-up-property: 1;\n}",
        );
        return returnValue;
      },
      name: "css-lint",
    },
    {
      breaks: "markdownlint: MD001, a heading level jumps two steps",
      deps: DOCS_DEPS,
      expect: "pre-commit: Markdown gate failed",
      file: AGENTS,
      gate: "lint:docs",
      mutate: (source) =>
        replaceFirst(source, "## Agent skills\n", "#### Agent skills\n"),
      name: "md-lint",
    },
    {
      breaks: "Oxfmt: JSON that does not parse",
      deps: DOCS_DEPS,
      expect: "pre-commit: staged format failed",
      file: ".markdownlint.json",
      gate: "format:staged",
      mutate: (source) => replaceFirst(source, "{}", "{,}"),
      name: "json-format",
    },
    {
      breaks: "Oxfmt: CSS spacing the hook formats and re-stages",
      deps: DOCS_DEPS,
      expect: "staged format rewrites and commits",
      expected: "pass",
      file: ALL_NOTES_CSS,
      gate: "format:staged",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          ".all-notes-collection-picker {\n  max-width: 230px;\n}",
          ".all-notes-collection-picker {\n  max-width:230px;\n}",
        );
        return returnValue;
      },
      name: "css-format",
    },
    {
      breaks: "Oxfmt: Markdown list markers the hook formats and re-stages",
      deps: DOCS_DEPS,
      expect: "staged format rewrites and commits",
      expected: "pass",
      file: MOVES_ADR,
      gate: "format:staged",
      mutate: (source) => source.replaceAll(/^- /gm, "* "),
      name: "md-format",
    },
    {
      breaks: "jscpd: a duplicated Rust test block raises the clone ratio",
      deps: DOCS_DEPS,
      expect: "pre-commit: Duplication check failed",
      file: RUST_TESTS,
      gate: "lint:dup",
      mutate: (source) => {
        const returnValue = duplicateRustTest(
          source,
          "http_error_maps_status_and_clamps_out_of_range",
        );
        return returnValue;
      },
      name: "dup",
    },
  ]);

export default CASES;
