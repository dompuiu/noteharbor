#!/usr/bin/env node
// Break one commit gate on purpose, stage the change, then restore it.
//
// Each case touches a single file so the hook stops at the expected gate
// instead of tripping an earlier one on the way. Format-only cases expect
// format:staged to rewrite the file and let the commit pass.
//
// The original bytes are saved under the Git directory before editing and
// written back by `reset`, which also unstages only that file. Nothing else in
// the tree is touched, so a worktree keeps unrelated work.
//
// Usage:
//   node scripts/gate-drill.js            list the cases
//   node scripts/gate-drill.js rust-test  apply one case and stage it
//   node scripts/gate-drill.js reset      restore the original bytes
//
// The commit fails in most cases. After a drill commit, drop it yourself;
// `reset` restores the original bytes either way.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const RUST_TESTS = "apps/editor/server-rust/src/error.rs";
const NOTE_TEST = "apps/editor/ui-react/src/components/NoteCounter.test.tsx";
const APP_VERSION = "apps/editor/ui-react/src/lib/version.ts";
const DEV_SCRIPT = "scripts/dev.js";
const AGENTS = "AGENTS.md";
const ALL_NOTES_CSS = "apps/editor/ui-react/src/styles/all-notes.css";
const MOVES_ADR = "docs/adr/0006-showcase-node-moves.md";

const UI_DEPS = "apps/editor/ui-react/node_modules";
const DOCS_DEPS = "node_modules";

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

function readState() {
  const path = statePath();
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

function clearState() {
  rmSync(statePath(), { force: true });
}

function writeState(state) {
  mkdirSync(dirname(statePath()), { recursive: true });
  writeFileSync(statePath(), `${JSON.stringify(state, null, 2)}\n`);
}

function insertBeforeLastBrace(source, snippet) {
  const at = source.lastIndexOf("}");
  if (at < 0) throw new Error("no closing brace to insert before");
  return source.slice(0, at) + snippet + source.slice(at);
}

function replaceFirst(source, anchor, next) {
  const at = source.indexOf(anchor);
  if (at < 0) throw new Error(`anchor not found: ${JSON.stringify(anchor)}`);
  return source.slice(0, at) + next + source.slice(at + anchor.length);
}

function rustCaseTest(snippet) {
  return (source) => insertBeforeLastBrace(source, snippet);
}

// One file, one broken check. `expect` is the gate line the hook prints, or
// what format:staged does for a pass case. `expected: "pass"` marks a
// Prettier-only edit that format:staged rewrites and re-stages, so the hook
// commits instead of refusing; every other case expects a refusal.
const CASES = [
  {
    name: "rust-fmt",
    deps: null,
    expect: "pre-commit: Rust lint failed",
    file: RUST_TESTS,
    mutate: rustCaseTest(`
    #[test]
    fn gate_drill_format_failure() {
            assert_eq!(1, 1);
    }
`),
    breaks: "rustfmt: indentation is off, so cargo fmt --check fails",
  },
  {
    name: "rust-clippy",
    deps: null,
    expect: "pre-commit: Rust lint failed",
    file: RUST_TESTS,
    mutate: rustCaseTest(`
    #[test]
    fn gate_drill_clippy_failure() {
        let values = vec![1];
        assert_eq!(values.len(), 1);
    }
`),
    breaks: "clippy: useless_vec, promoted to an error by -D warnings",
  },
  {
    name: "rust-test",
    deps: null,
    expect: "pre-commit: Rust tests failed",
    file: RUST_TESTS,
    mutate: rustCaseTest(`
    #[test]
    fn gate_drill_test_failure() {
        assert_eq!(1, 2);
    }
`),
    breaks: "cargo test: an assertion that cannot pass",
  },
  {
    name: "ts-lint",
    deps: UI_DEPS,
    expect: "pre-commit: UI oxlint failed",
    file: NOTE_TEST,
    mutate: (source) =>
      replaceFirst(
        source,
        "    const { container } = renderCounter();\n",
        "    const { container } = renderCounter();\n" +
          "    Promise.resolve(1);\n",
      ),
    breaks: "oxlint: typescript/no-floating-promises",
  },
  {
    name: "ts-tsc",
    deps: UI_DEPS,
    expect: "pre-commit: UI typecheck failed",
    file: NOTE_TEST,
    mutate: (source) =>
      replaceFirst(
        source,
        "    const { container } = renderCounter();\n",
        "    const { container } = renderCounter();\n" +
          '    const gateDrill: number = "nine";\n' +
          "    expect(gateDrill).toBe(9);\n",
      ),
    breaks: "tsc: a string assigned to a number",
  },
  {
    name: "ts-arch",
    deps: UI_DEPS,
    expect: "pre-commit: UI import boundary check failed",
    file: APP_VERSION,
    mutate: (source) =>
      replaceFirst(
        source,
        "export { APP_VERSION };\n",
        'import { TOAST_DURATION_MS } from "../components/Toast";\n' +
          "export { APP_VERSION };\n" +
          "export const gateDrillBoundary = TOAST_DURATION_MS;\n",
      ),
    breaks: "dependency-cruiser: lib imports a component",
  },
  {
    name: "ts-dead",
    deps: UI_DEPS,
    expect: "pre-commit: UI dead-code check failed",
    file: APP_VERSION,
    mutate: (source) =>
      replaceFirst(
        source,
        "export { APP_VERSION };\n",
        "export { APP_VERSION };\nexport const gateDrillUnused = 1;\n",
      ),
    breaks: "knip: an unused export",
  },
  {
    name: "ts-test",
    deps: UI_DEPS,
    expect: "pre-commit: UI tests failed",
    file: NOTE_TEST,
    mutate: (source) => replaceFirst(source, '"3 / 9"', '"3/9"'),
    breaks: "vitest: a wrong expectation",
  },
  {
    name: "scripts-lint",
    deps: DOCS_DEPS,
    expect: "pre-commit: scripts oxlint failed",
    file: DEV_SCRIPT,
    mutate: (source) =>
      replaceFirst(
        source,
        'import { spawn } from "node:child_process";\n',
        'Promise.resolve(1);\nimport { spawn } from "node:child_process";\n',
      ),
    breaks: "oxlint: typescript/no-floating-promises",
  },
  {
    name: "md-lint",
    deps: DOCS_DEPS,
    expect: "pre-commit: Markdown gate failed",
    file: AGENTS,
    mutate: (source) =>
      replaceFirst(source, "## Commit hooks\n\n", "## Commit hooks\n"),
    breaks: "markdownlint: MD022, no blank line after a heading",
  },
  {
    name: "json-format",
    deps: DOCS_DEPS,
    expect: "pre-commit: staged format failed",
    file: ".markdownlint.json",
    mutate: (source) => replaceFirst(source, "{}", "{,}"),
    breaks: "Prettier: JSON that does not parse",
  },
  {
    name: "css-format",
    deps: DOCS_DEPS,
    expect: "staged format rewrites and commits",
    expected: "pass",
    file: ALL_NOTES_CSS,
    mutate: (source) =>
      replaceFirst(
        source,
        ".all-notes-collection-picker {\n  max-width: 230px;\n}",
        ".all-notes-collection-picker {\n  max-width:230px;\n}",
      ),
    breaks: "Prettier: CSS spacing the hook formats and re-stages",
  },
  {
    name: "md-prettier",
    deps: DOCS_DEPS,
    expect: "staged format rewrites and commits",
    expected: "pass",
    file: MOVES_ADR,
    mutate: (source) => source.replace(/^- /gm, "* "),
    breaks: "Prettier: Markdown list markers the hook formats and re-stages",
  },
];

function usage() {
  console.log(`usage: node scripts/gate-drill.js [case|reset]
       node scripts/gate-drill.js --list

Cases break one gate each; apply one, try to commit, then reset.`);
}

function commitOutcome(item) {
  return item.expected === "pass" ? "expected to commit" : "must refuse";
}

function list() {
  const width = Math.max(...CASES.map(({ name }) => name.length));
  console.log("case".padEnd(width + 2) + "gate");
  for (const item of CASES) {
    console.log(
      `${item.name.padEnd(width + 2)}${item.expect.replace("pre-commit: ", "")}`,
    );
  }
  console.log("\nApply one with `node scripts/gate-drill.js <case>`.");
}

function requireCleanTree() {
  const dirty = git("status", "--porcelain", "--untracked-files=no");
  if (dirty !== "") {
    console.error(
      "gate-drill: the tree has tracked changes; commit or stash them first.",
    );
    process.exit(1);
  }
}

function requireHooks() {
  let hooks = "";
  try {
    hooks = git("config", "--get", "core.hooksPath");
  } catch {
    hooks = "";
  }
  if (hooks !== ".githooks") {
    console.error(
      "gate-drill: Git is not running the committed hooks; run " +
        "`pnpm install` (or `node scripts/install-hooks.js`) first.",
    );
    process.exit(1);
  }
}

function requireDeps(item) {
  if (item.deps === null) return;
  if (existsSync(join(ROOT, item.deps))) return;
  console.error(
    `gate-drill: ${item.name} needs ${item.deps}; run \`pnpm install\` first.`,
  );
  process.exit(1);
}

function apply(name) {
  const item = CASES.find((candidate) => candidate.name === name);
  if (!item) {
    console.error(`gate-drill: unknown case '${name}'.`);
    console.error("Run without an argument to list the cases.");
    process.exit(2);
  }

  const state = readState();
  if (state) {
    console.error(
      `gate-drill: '${state.case}' is still applied; run ` +
        "`node scripts/gate-drill.js reset` first.",
    );
    process.exit(1);
  }

  requireHooks();
  requireCleanTree();
  requireDeps(item);

  const path = join(ROOT, item.file);
  const source = readFileSync(path, "utf8");
  let next;
  try {
    next = item.mutate(source);
  } catch (error) {
    console.error(`gate-drill: ${item.file} moved: ${error.message}`);
    console.error("Update the case anchors in scripts/gate-drill.js.");
    process.exit(1);
  }
  if (next === source) {
    console.error("gate-drill: the case changed nothing; the anchor is stale.");
    process.exit(1);
  }

  writeState({
    case: item.name,
    file: item.file,
    original: source,
    head: git("rev-parse", "HEAD"),
  });
  writeFileSync(path, next);
  git("add", "--", item.file);

  console.log(`gate-drill: applied ${item.name} to ${item.file}`);
  console.log(`  breaks:  ${item.breaks}`);
  console.log(`  expect:  ${item.expect}`);
  console.log(`  commit:  git commit -m drill    (${commitOutcome(item)})`);
  console.log("  restore: node scripts/gate-drill.js reset");
}

function reset() {
  const state = readState();
  if (!state) {
    console.log("gate-drill: nothing to reset.");
    return;
  }

  const path = join(ROOT, state.file);
  if (git("rev-parse", "HEAD") !== state.head) {
    console.error(
      "gate-drill: HEAD moved since the case was applied; restoring the " +
        "bytes only. Drop any drill commit yourself.",
    );
  }
  git("reset", "-q", "--", state.file);
  writeFileSync(path, state.original);
  clearState();
  console.log(`gate-drill: restored ${state.file}`);
}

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
