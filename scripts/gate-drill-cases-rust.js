// Gate-drill cases for the Rust, TypeScript, and viewer gates.
import gateDrillModel from "./gate-drill-model.js";
import gateDrillPaths from "./gate-drill-paths.js";

/** @typedef {import("./gate-drill-model.js").DrillCase} DrillCase */

const {
    APP_VERSION,
    DENY_TOML,
    NOTE_TEST,
    RUST_TESTS,
    UI_DEPS,
    VIEWER_DEPS,
    VIEWER_INFO,
    VIEWER_TEST,
  } = gateDrillPaths,
  { replaceFirst, rustCaseTest } = gateDrillModel,
  // One file, one broken check. `gate` names the manifest gate the hook stops
  // At. `expect` is the gate line the hook prints, or what `format:staged` does
  // For a pass case. `expected: "pass"` marks an Oxfmt formatting edit that
  // `format:staged` rewrites and re-stages, so the hook commits instead of
  // Refusing; every other case expects a refusal.
  CASES = /** @type {DrillCase[]} */ ([
    {
      breaks: "rustfmt: indentation is off, so cargo fmt --check fails",
      deps: undefined,
      expect: "pre-commit: Rust lint failed",
      file: RUST_TESTS,
      gate: "lint:editor:rust",
      mutate: rustCaseTest(`
#[test]
fn gate_drill_format_failure() {
        assert_eq!(1, 1);
}
`),
      name: "rust-fmt",
    },
    {
      breaks: "clippy: useless_vec, promoted to an error by -D warnings",
      deps: undefined,
      expect: "pre-commit: Rust lint failed",
      file: RUST_TESTS,
      gate: "lint:editor:rust",
      mutate: rustCaseTest(`
#[test]
fn gate_drill_clippy_failure() {
    let values = vec![1];
    assert_eq!(values.len(), 1);
}
`),
      name: "rust-clippy",
    },
    {
      breaks: "cargo test: an assertion that cannot pass",
      deps: undefined,
      expect: "pre-commit: Rust tests failed",
      file: RUST_TESTS,
      gate: "test:editor:rust",
      mutate: rustCaseTest(`
#[test]
fn gate_drill_test_failure() {
    assert_eq!(1, 2);
}
`),
      name: "rust-test",
    },
    {
      breaks: "cargo-deny: MIT is removed from the allowed licences",
      deps: undefined,
      expect: "pre-commit: dependency audit failed",
      file: DENY_TOML,
      gate: "lint:editor:rust:deps",
      mutate: (source) => replaceFirst(source, '    "MIT",\n', ""),
      name: "rust-deps",
    },
    {
      breaks: "suppressions: a new lint-disable comment in a UI test",
      deps: UI_DEPS,
      expect: "pre-commit: Solid UI lint suppressions grew",
      file: NOTE_TEST,
      gate: "lint:editor:ui:suppressions",
      mutate: (source) => `// eslint-disable-next-line max-lines\n${source}`,
      name: "ts-suppression",
    },
    {
      breaks: "oxlint: typescript/no-floating-promises",
      deps: UI_DEPS,
      expect: "pre-commit: UI oxlint failed",
      file: NOTE_TEST,
      gate: "lint:editor:ui:oxlint",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          "    expect(onNext).toHaveBeenCalledTimes(1);\n",
          "    expect(onNext).toHaveBeenCalledTimes(1);\n" +
            "    Promise.resolve(1);\n",
        );
        return returnValue;
      },
      name: "ts-lint",
    },
    {
      breaks: "tsc: a string assigned to a number",
      deps: UI_DEPS,
      expect: "pre-commit: UI typecheck failed",
      file: NOTE_TEST,
      gate: "lint:editor:ui:tsc",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          "    expect(onNext).toHaveBeenCalledTimes(1);\n",
          "    expect(onNext).toHaveBeenCalledTimes(1);\n" +
            '    const gateDrill: number = "nine";\n' +
            "    expect(gateDrill).toBe(9);\n",
        );
        return returnValue;
      },
      name: "ts-tsc",
    },
    {
      breaks: "dependency-cruiser: lib imports a component",
      deps: UI_DEPS,
      expect: "pre-commit: UI import boundary check failed",
      file: APP_VERSION,
      gate: "lint:editor:ui:arch",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          "export default APP_VERSION;\n",
          'import toastModule from "../components/toast";\n' +
            "export default APP_VERSION;\n" +
            "export const gateDrillBoundary = toastModule;\n",
        );
        return returnValue;
      },
      name: "ts-arch",
    },
    {
      breaks: "knip: an unused export",
      deps: UI_DEPS,
      expect: "pre-commit: UI dead-code check failed",
      file: APP_VERSION,
      gate: "lint:editor:ui:dead",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          "export default APP_VERSION;\n",
          "export default APP_VERSION;\nexport const gateDrillUnused = 1;\n",
        );
        return returnValue;
      },
      name: "ts-dead",
    },
    {
      breaks: "vitest: a wrong expectation",
      deps: UI_DEPS,
      expect: "pre-commit: UI tests failed",
      file: NOTE_TEST,
      gate: "test:editor:ui",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          "expect(onNext).toHaveBeenCalledTimes(1);",
          "expect(onNext).toHaveBeenCalledTimes(2);",
        );
        return returnValue;
      },
      name: "ts-test",
    },
    {
      breaks: "flutter analyze: a string constant assigned to an int",
      deps: VIEWER_DEPS,
      expect: "pre-commit: Viewer lint failed",
      file: VIEWER_INFO,
      gate: "lint:viewer",
      install: "run `cd apps/viewer/flutter && flutter pub get` first.",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          "abstract final class AppInfo {\n",
          "abstract final class AppInfo {\n" +
            "  static const int gateDrill = 'not a number';\n",
        );
        return returnValue;
      },
      name: "viewer-lint",
    },
    {
      breaks: "flutter test: a wrong default width expectation",
      deps: VIEWER_DEPS,
      expect: "pre-commit: Viewer tests failed",
      file: VIEWER_TEST,
      gate: "test:viewer",
      install: "run `cd apps/viewer/flutter && flutter pub get` first.",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          "expect(WindowGeometry.defaults.width, 393);",
          "expect(WindowGeometry.defaults.width, 394);",
        );
        return returnValue;
      },
      name: "viewer-test",
    },
  ]);

export default CASES;
