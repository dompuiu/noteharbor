#!/usr/bin/env node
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
import { dirname, join, resolve } from "node:path";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";

/**
 * @typedef {{
 *   name: string,
 *   gate: string,
 *   deps: string | null,
 *   install?: string,
 *   expect: string,
 *   expected?: string,
 *   file: string,
 *   mutate: (source: string) => string,
 *   breaks: string,
 * }} DrillCase
 * @typedef {{ case: string, file: string, original: string, head: string }} DrillState
 */

const ROOT = resolve(import.meta.dirname, ".."),
  RUST_TESTS = "apps/editor/server-rust/src/error.rs",
  NOTE_TEST = "apps/editor/ui-react/src/components/note-counter.test.tsx",
  APP_VERSION = "apps/editor/ui-react/src/lib/version.ts",
  DEV_SCRIPT = "scripts/dev.js",
  AGENTS = "AGENTS.md",
  DENY_TOML = "deny.toml",
  VIEWER_INFO = "apps/viewer/flutter/lib/app/app_info.dart",
  VIEWER_TEST = "apps/viewer/flutter/test/window_geometry_test.dart",
  SCCACHE_TEST = "scripts/setup-sccache.test.js",
  ALL_NOTES_CSS = "apps/editor/ui-react/src/styles/all-notes.css",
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
      deps: null,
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
      deps: null,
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
      deps: null,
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
      deps: null,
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
      mutate: (source) =>
        replaceFirst(
          source,
          "    const { container } = renderCounter();\n",
          "    const { container } = renderCounter();\n" +
            "    Promise.resolve(1);\n",
        ),
      name: "ts-lint",
    },
    {
      breaks: "tsc: a string assigned to a number",
      deps: UI_DEPS,
      expect: "pre-commit: UI typecheck failed",
      file: NOTE_TEST,
      gate: "lint:editor:ui:tsc",
      mutate: (source) =>
        replaceFirst(
          source,
          "    const { container } = renderCounter();\n",
          "    const { container } = renderCounter();\n" +
            '    const gateDrill: number = "nine";\n' +
            "    expect(gateDrill).toBe(9);\n",
        ),
      name: "ts-tsc",
    },
    {
      breaks: "dependency-cruiser: lib imports a component",
      deps: UI_DEPS,
      expect: "pre-commit: UI import boundary check failed",
      file: APP_VERSION,
      gate: "lint:editor:ui:arch",
      mutate: (source) =>
        replaceFirst(
          source,
          "export { APP_VERSION };\n",
          'import { TOAST_DURATION_MS } from "../components/Toast";\n' +
            "export { APP_VERSION };\n" +
            "export const gateDrillBoundary = TOAST_DURATION_MS;\n",
        ),
      name: "ts-arch",
    },
    {
      breaks: "knip: an unused export",
      deps: UI_DEPS,
      expect: "pre-commit: UI dead-code check failed",
      file: APP_VERSION,
      gate: "lint:editor:ui:dead",
      mutate: (source) =>
        replaceFirst(
          source,
          "export { APP_VERSION };\n",
          "export { APP_VERSION };\nexport const gateDrillUnused = 1;\n",
        ),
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
      mutate: (source) =>
        replaceFirst(
          source,
          "abstract final class AppInfo {\n",
          "abstract final class AppInfo {\n" +
            "  static const int gateDrill = 'not a number';\n",
        ),
      name: "viewer-lint",
    },
    {
      breaks: "flutter test: a wrong default width expectation",
      deps: VIEWER_DEPS,
      expect: "pre-commit: Viewer tests failed",
      file: VIEWER_TEST,
      gate: "test:viewer",
      install: "run `cd apps/viewer/flutter && flutter pub get` first.",
      mutate: (source) =>
        replaceFirst(
          source,
          "expect(WindowGeometry.defaults.width, 393);",
          "expect(WindowGeometry.defaults.width, 394);",
        ),
      name: "viewer-test",
    },
    {
      breaks: "oxlint: typescript/no-floating-promises",
      deps: DOCS_DEPS,
      expect: "pre-commit: scripts oxlint failed",
      file: DEV_SCRIPT,
      gate: "lint:scripts",
      mutate: (source) =>
        replaceFirst(
          source,
          'import { spawn } from "node:child_process";\n',
          'Promise.resolve(1);\nimport { spawn } from "node:child_process";\n',
        ),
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
      breaks: "node:test: a wrong expectation in the scripts suite",
      deps: DOCS_DEPS,
      expect: "pre-commit: scripts tests failed",
      file: SCCACHE_TEST,
      gate: "test:scripts",
      mutate: (source) =>
        replaceFirst(
          source,
          'assert.equal(linux.binary, "sccache");',
          'assert.equal(linux.binary, "gate-drill");',
        ),
      name: "scripts-test",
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
      mutate: (source) =>
        replaceFirst(
          source,
          ".all-notes-collection-picker {\n  max-width: 230px;\n}",
          ".all-notes-collection-picker {\n  max-width:230px;\n}",
        ),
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
      mutate: (source) =>
        duplicateRustTest(
          source,
          "http_error_maps_status_and_clamps_out_of_range",
        ),
      name: "dup",
    },
  ]),
  entry = process.argv[1] ? realpathSync(process.argv[1]) : "";

/**
 * @param {...string} args
 * @returns {string}
 */
function git(...args) {
  return execFileSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function gitDir() {
  return git("rev-parse", "--absolute-git-dir");
}

function statePath() {
  return join(gitDir(), "gate-drill.json");
}

/**
 * @returns {DrillState | null}
 */
function readState() {
  const path = statePath();
  if (!existsSync(path)) {
    return null;
  }
  return JSON.parse(readFileSync(path, "utf8"));
}

function clearState() {
  rmSync(statePath(), { force: true });
}

/**
 * @param {DrillState} state
 * @returns {void}
 */
function writeState(state) {
  mkdirSync(dirname(statePath()), { recursive: true });
  writeFileSync(statePath(), `${JSON.stringify(state, null, 2)}\n`);
}

/**
 * @param {string} source
 * @param {string} snippet
 * @returns {string}
 */
function insertBeforeLastBrace(source, snippet) {
  const at = source.lastIndexOf("}");
  if (at === -1) {
    throw new Error("no closing brace to insert before");
  }
  return source.slice(0, at) + snippet + source.slice(at);
}

/**
 * @param {string} source
 * @param {string} anchor
 * @param {string} next
 * @returns {string}
 */
function replaceFirst(source, anchor, next) {
  const at = source.indexOf(anchor);
  if (at === -1) {
    throw new Error(`anchor not found: ${JSON.stringify(anchor)}`);
  }
  return source.slice(0, at) + next + source.slice(at + anchor.length);
}

/**
 * @param {string} snippet
 * @returns {(source: string) => string}
 */
function rustCaseTest(snippet) {
  return (source) => insertBeforeLastBrace(source, snippet);
}

/**
 * @param {string} source
 * @param {string} name
 * @returns {string}
 */
function duplicateRustBlock(source, name) {
  const startAnchor = `    #[tokio::test]\n    async fn ${name}() {`,
    start = source.indexOf(startAnchor),
    end = source.indexOf("\n    }\n", start);
  if (start === -1) {
    throw new Error(`anchor not found: ${startAnchor}`);
  }
  if (end === -1) {
    throw new Error(`end of ${name} not found`);
  }
  return source.slice(start, end + "\n    }".length);
}

/**
 * @param {string} source
 * @param {string} block
 * @returns {string}
 */
function insertRustBlock(source, block) {
  const insertAt = source.indexOf("\n}\n\n#[cfg(test)]\nmod coverage_tests");
  if (insertAt === -1) {
    throw new Error("anchor not found: end of tests module");
  }
  return `${source.slice(0, insertAt)}\n\n${block}${source.slice(insertAt)}`;
}

/**
 * @param {string} source
 * @param {string} name
 * @returns {string}
 */
function duplicateRustTest(source, name) {
  const block = duplicateRustBlock(source, name),
    copy = replaceFirst(
      block,
      `async fn ${name}()`,
      "async fn gate_drill_duplicate_http_error()",
    );
  return insertRustBlock(source, copy);
}

function usage() {
  console.log(`usage: node scripts/gate-drill.js [case|reset]
       node scripts/gate-drill.js --list

Cases break one gate each; apply one, try to commit, then reset.`);
}

/**
 * @param {DrillCase} item
 * @returns {string}
 */
function commitOutcome(item) {
  return item.expected === "pass" ? "expected to commit" : "must refuse";
}

function list() {
  const width = Math.max(...CASES.map(({ name }) => name.length)),
    caseLabel = "case".padEnd(width + 2);
  console.log(`${caseLabel}gate`);
  for (const item of CASES) {
    console.log(
      `${item.name.padEnd(width + 2)}${item.expect.replace("pre-commit: ", "")}`,
    );
  }
  console.log("\nApply one with `node scripts/gate-drill.js <case>`.");
}

function requireCleanTree() {
  const dirty = git("status", "--porcelain", "--untracked-files=no");
  if (dirty === "") {
    return;
  }

  console.error(
    "gate-drill: the tree has tracked changes; commit or stash them first.",
  );
  process.exit(1);
}

function requireHooks() {
  let hooks = "";
  try {
    hooks = git("config", "--get", "core.hooksPath");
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
  process.exit(1);
}

/**
 * @param {DrillCase} item
 * @returns {void}
 */
function requireDeps(item) {
  if (item.deps === null) {
    return;
  }
  if (existsSync(join(ROOT, item.deps))) {
    return;
  }
  console.error(
    `gate-drill: ${item.name} needs ${item.deps}; ${
      item.install ?? "run `pnpm install` first."
    }`,
  );
  process.exit(1);
}

/**
 * @param {string} name
 * @returns {DrillCase}
 */
function findCase(name) {
  const item = CASES.find((candidate) => candidate.name === name);
  if (!item) {
    console.error(`gate-drill: unknown case '${name}'.`);
    console.error("Run without an argument to list the cases.");
    process.exit(2);
  }
  return item;
}

function requireNoState() {
  const state = readState();
  if (!state) {
    return;
  }

  console.error(
    `gate-drill: '${state.case}' is still applied; run ` +
      "`node scripts/gate-drill.js reset` first.",
  );
  process.exit(1);
}

/**
 * @param {DrillCase} item
 * @param {string} source
 * @returns {string}
 */
function applyMutation(item, source) {
  try {
    return item.mutate(source);
  } catch (error) {
    console.error(
      `gate-drill: ${item.file} moved: ${/** @type {Error} */ (error).message}`,
    );
    console.error("Update the case anchors in scripts/gate-drill.js.");
    process.exit(1);
  }
}

/**
 * @param {string} source
 * @param {string} next
 * @returns {void}
 */
function requireChanged(source, next) {
  if (next !== source) {
    return;
  }

  console.error("gate-drill: the case changed nothing; the anchor is stale.");
  process.exit(1);
}

/**
 * @param {DrillCase} item
 * @returns {{ path: string, source: string, next: string }}
 */
function mutateItem(item) {
  const path = join(ROOT, item.file),
    source = readFileSync(path, "utf8"),
    next = applyMutation(item, source);
  requireChanged(source, next);
  return { next, path, source };
}

/**
 * @param {DrillCase} item
 * @param {{ path: string, source: string, next: string }} mutated
 * @returns {void}
 */
function stageApplied(item, { path, source, next }) {
  writeState({
    case: item.name,
    file: item.file,
    head: git("rev-parse", "HEAD"),
    original: source,
  });
  writeFileSync(path, next);
  git("add", "--", item.file);
}

/**
 * @param {DrillCase} item
 * @returns {void}
 */
function printApplied(item) {
  console.log(`gate-drill: applied ${item.name} to ${item.file}`);
  console.log(`  breaks:  ${item.breaks}`);
  console.log(`  expect:  ${item.expect}`);
  console.log(`  commit:  git commit -m drill    (${commitOutcome(item)})`);
  console.log("  restore: node scripts/gate-drill.js reset");
}

/**
 * @param {DrillCase} item
 * @returns {void}
 */
function applyItem(item) {
  const mutated = mutateItem(item);
  stageApplied(item, mutated);
  printApplied(item);
}

/**
 * @param {string} name
 * @returns {void}
 */
function apply(name) {
  const item = findCase(name);
  requireNoState();
  requireHooks();
  requireCleanTree();
  requireDeps(item);
  applyItem(item);
}

/**
 * @param {DrillState} state
 * @returns {void}
 */
function restoreFile(state) {
  if (git("rev-parse", "HEAD") !== state.head) {
    console.error(
      "gate-drill: HEAD moved since the case was applied; restoring the " +
        "bytes only. Drop any drill commit yourself.",
    );
  }
  git("reset", "-q", "--", state.file);
  writeFileSync(join(ROOT, state.file), state.original);
}

function reset() {
  const state = readState();
  if (!state) {
    console.log("gate-drill: nothing to reset.");
    return;
  }
  restoreFile(state);
  clearState();
  console.log(`gate-drill: restored ${state.file}`);
}

if (entry === realpathSync(import.meta.filename)) {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--list")) {
    list();
  } else if (args.length > 1) {
    usage();
    process.exit(2);
  } else if (args[0] === "reset") {
    reset();
  } else if (args[0] === "--help" || args[0] === "-h") {
    usage();
  } else {
    apply(args[0]);
  }
}

export { CASES };
