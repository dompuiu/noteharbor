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
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import entryPath from "./entry.js";
import { execFileSync } from "node:child_process";
import nodePath from "node:path";

const { duplicateRustBlock, duplicateRustTest, replaceFirst, rustCaseTest } = {
    /**
    @param {string} source
    @param {string} name
    @returns {string}
    */
    duplicateRustBlock: (source, name) => {
      const startAnchor = `#[tokio::test]\nasync fn ${name}() {`,
        start = source.indexOf(startAnchor),
        end = source.indexOf("\n}\n", start);
      if (start === -1) {
        throw new Error(`anchor not found: ${startAnchor}`);
      }
      if (end === -1) {
        throw new Error(`end of ${name} not found`);
      }
      return source.slice(start, end + "\n}".length);
    },
    /**
    @param {string} source
    @param {string} name
    @returns {string}
    */
    duplicateRustTest: (source, name) => {
      const block = duplicateRustBlock(source, name),
        copy = replaceFirst(
          block,
          `async fn ${name}()`,
          "async fn gate_drill_duplicate_http_error()",
        );
      return `${source}\n${copy}\n`;
    },
    /**
    @param {string} source
    @param {string} anchor
    @param {string} next
    @returns {string}
    */
    replaceFirst: (source, anchor, next) => {
      const at = source.indexOf(anchor);
      if (at === -1) {
        throw new Error(`anchor not found: ${JSON.stringify(anchor)}`);
      }
      return source.slice(0, at) + next + source.slice(at + anchor.length);
    },
    /**
    @param {string} snippet
    @returns {(source: string) => string}
    */
    rustCaseTest: (snippet) => (source) => source + snippet,
  },
  /** @typedef {{ readonly name: string, readonly gate: string, readonly deps: string | undefined, readonly install?: string, readonly expect: string, readonly expected?: string, readonly file: string, readonly mutate: (source: string) => string, readonly breaks: string }} DrillCase */
  /** @typedef {{ readonly case: string, readonly file: string, readonly original: string, readonly head: string }} DrillState */
  { dirname, join, resolve } = nodePath,
  ROOT = resolve(import.meta.dirname, ".."),
  RUST_TESTS = "apps/editor/server-rust/src/error/tests.rs",
  NOTE_TEST = "apps/editor/ui-react/tests/components/note-counter.test.tsx",
  APP_VERSION = "apps/editor/ui-react/src/lib/version.ts",
  DEV_SCRIPT = "scripts/development.js",
  AGENTS = "AGENTS.md",
  DENY_TOML = "deny.toml",
  VIEWER_INFO = "apps/viewer/flutter/lib/app/app_info.dart",
  VIEWER_TEST = "apps/viewer/flutter/test/app/window/window_geometry_test.dart",
  SCCACHE_TEST = "scripts/tests/setup-sccache.test.js",
  ALL_NOTES_CSS = "apps/editor/ui-react/src/styles/all-notes.css",
  TAGS_CSS = "apps/editor/ui-react/src/styles/tags.css",
  MOVES_ADR = "docs/adr/0006-showcase-node-moves.md",
  UI_DEPS = "apps/editor/ui-react/node_modules",
  VIEWER_DEPS = "apps/viewer/flutter/.dart_tool",
  DOCS_DEPS = "node_modules",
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
      breaks: "oxlint: typescript/no-floating-promises",
      deps: UI_DEPS,
      expect: "pre-commit: UI oxlint failed",
      file: NOTE_TEST,
      gate: "lint:editor:ui:oxlint",
      mutate: (source) => {
        const returnValue = replaceFirst(
          source,
          "    const { container } = renderCounter();\n",
          "    const { container } = renderCounter();\n" +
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
          "    const { container } = renderCounter();\n",
          "    const { container } = renderCounter();\n" +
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
          "export { APP_VERSION };\n",
          'import { TOAST_DURATION_MS } from "../components/Toast";\n' +
            "export { APP_VERSION };\n" +
            "export const gateDrillBoundary = TOAST_DURATION_MS;\n",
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
          "export { APP_VERSION };\n",
          "export { APP_VERSION };\nexport const gateDrillUnused = 1;\n",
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
      mutate: (source) => replaceFirst(source, '"3 / 9"', '"3/9"'),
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
  ]),
  {
    apply,
    applyItem,
    applyMutation,
    clearState,
    commitOutcome,
    exit,
    findCase,
    git,
    gitDirectory,
    list,
    mutateItem,
    printApplied,
    readState,
    requireChanged,
    requireCleanTree,
    requireDependencies,
    requireHooks,
    requireNoState,
    reset,
    restoreFile,
    setExitCode,
    stageApplied,
    statePath,
    usage,
    writeState,
  } = {
    /**
    @param {string} name
    @returns {void}
    */
    apply: (name) => {
      const item = findCase(name);
      requireNoState();
      requireHooks();
      requireCleanTree();
      requireDependencies(item);
      applyItem(item);
    },
    /**
    @param {DrillCase} item
    @returns {void}
    */
    applyItem: (item) => {
      const mutated = mutateItem(item);
      stageApplied(item, mutated);
      printApplied(item);
    },
    /**
    @param {DrillCase} item
    @param {string} source
    @returns {string}
    */
    applyMutation: (item, source) => {
      try {
        return item.mutate(source);
      } catch (error) {
        let message = String(error);
        if (
          typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ) {
          message = error.message;
        }
        console.error(`gate-drill: ${item.file} moved: ${message}`);
        console.error("Update the case anchors in scripts/gate-drill.js.");
        throw exit(1);
      }
    },
    clearState: () => {
      rmSync(statePath(), { force: true });
    },
    /**
    @param {DrillCase} item
    @returns {string}
    */
    commitOutcome: (item) => {
      if (item.expected === "pass") {
        return "expected to commit";
      }
      return "must refuse";
    },
    /** @type {(code: number) => Error & { exitCode: number }} */
    exit: (code) => Object.assign(new Error("exit"), { exitCode: code }),
    /**
    @param {string} name
    @returns {DrillCase}
    */
    findCase: (name) => {
      const item = CASES.find((candidate) => candidate.name === name);
      if (!item) {
        console.error(`gate-drill: unknown case '${name}'.`);
        console.error("Run without an argument to list the cases.");
        throw exit(2);
      }
      return item;
    },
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
    list: () => {
      const width = Math.max(...CASES.map(({ name }) => name.length)),
        caseLabel = "case".padEnd(width + 2);
      console.log(`${caseLabel}gate`);
      for (const item of CASES) {
        console.log(
          `${item.name.padEnd(width + 2)}${item.expect.replace("pre-commit: ", "")}`,
        );
      }
      console.log("\nApply one with `node scripts/gate-drill.js <case>`.");
    },
    /**
    @param {DrillCase} item
    @returns {{ path: string, source: string, next: string }}
    */
    mutateItem: (item) => {
      const path = join(ROOT, item.file),
        source = readFileSync(path, "utf8"),
        next = applyMutation(item, source);
      requireChanged(source, next);
      return { next, path, source };
    },
    /**
    @param {DrillCase} item
    @returns {void}
    */
    printApplied: (item) => {
      console.log(`gate-drill: applied ${item.name} to ${item.file}`);
      console.log(`  breaks:  ${item.breaks}`);
      console.log(`  expect:  ${item.expect}`);
      console.log(`  commit:  git commit -m drill    (${commitOutcome(item)})`);
      console.log("  restore: node scripts/gate-drill.js reset");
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
        if (
          typeof parsed !== "object" ||
          parsed === null ||
          !("case" in parsed) ||
          typeof parsed.case !== "string" ||
          !("file" in parsed) ||
          typeof parsed.file !== "string" ||
          !("head" in parsed) ||
          typeof parsed.head !== "string" ||
          !("original" in parsed) ||
          typeof parsed.original !== "string"
        ) {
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
    /**
    @param {string} source
    @param {string} next
    @returns {void}
    */
    requireChanged: (source, next) => {
      if (next !== source) {
        return;
      }

      console.error(
        "gate-drill: the case changed nothing; the anchor is stale.",
      );
      throw exit(1);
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
    /**
    @param {DrillCase} item
    @returns {void}
    */
    requireDependencies: (item) => {
      if (item.deps === undefined || existsSync(join(ROOT, item.deps))) {
        return;
      }
      console.error(
        `gate-drill: ${item.name} needs ${item.deps}; ${
          item.install ?? "run `pnpm install` first."
        }`,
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
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: (code) => {
      process.exitCode = code;
    },
    /**
    @param {DrillCase} item
    @param {{ readonly path: string, readonly source: string, readonly next: string }} mutated
    @returns {void}
    */
    stageApplied: (item, { path, source, next }) => {
      writeState({
        case: item.name,
        file: item.file,
        head: git(["rev-parse", "HEAD"]),
        original: source,
      });
      writeFileSync(path, next);
      git(["add", "--", item.file]);
    },
    statePath: () => join(gitDirectory(), "gate-drill.json"),
    usage: () => {
      console.log(`usage: node scripts/gate-drill.js [case|reset]
       node scripts/gate-drill.js --list

Cases break one gate each; apply one, try to commit, then reset.`);
    },
    /**
    @param {DrillState} state
    @returns {void}
    */
    writeState: (state) => {
      mkdirSync(dirname(statePath()), { recursive: true });
      writeFileSync(statePath(), `${JSON.stringify(state, undefined, 2)}\n`);
    },
  },
  entry = entryPath(process.argv[1]);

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
      exitCode = error.exitCode;
      hasExitCode = true;
    }
    if (!hasExitCode) {
      throw error;
    }
    setExitCode(exitCode);
  }
}

export default CASES;
