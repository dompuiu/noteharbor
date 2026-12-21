// Keep the commit gate manifest honest: every script a gate runs exists in
// `package.json`, and every leaf lint, test, or gate script is covered by a gate,
// The pre-push hook, or a written exemption.
import { GATES, SCRIPT_EXEMPTIONS, TOOL_KINDS } from "../gates.js";
import { CASES } from "../gate-drill.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

const ROOT = resolve(import.meta.dirname, "../.."),
  { scripts } = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")),
  prePushHook = readFileSync(resolve(ROOT, ".githooks/pre-push"), "utf8"),
  SCRIPT_PREFIX = /^(?:lint|test|gate)(?::|$)/,
  AGGREGATE_RUN = /\b(?:npm|pnpm)\s+run\s+[\w:-]+/,
  PRE_PUSH_COMMAND =
    /^(?:(?:if|then|elif|else)\s+|&&\s*|\|\|\s*)?pnpm\s+(?:run\s+)?(?<script>[A-Za-z][\w:-]*)/;

function prePushScripts() {
  const names = new Set();
  for (const line of prePushHook.split("\n")) {
    const trimmed = line.trimStart();
    if (trimmed.startsWith("#")) {
      continue;
    }
    {
      const match = PRE_PUSH_COMMAND.exec(trimmed);
      if (match) {
        names.add(match[1]);
      }
    }
  }
  return names;
}

function leafScripts() {
  return Object.entries(scripts)
    .filter(([name]) => SCRIPT_PREFIX.test(name))
    .filter(([, command]) => !AGGREGATE_RUN.test(command))
    .map(([name]) => name);
}

/**
 * @param {import("../gates.js").Gate} gate
 * @returns {void}
 */
function assertGateDeps(gate) {
  for (const dep of gate.deps) {
    assert.ok(
      TOOL_KINDS.has(dep.tool),
      `${gate.id} has unknown tool ${dep.tool}`,
    );
    assert.ok(
      dep.missing.message,
      `${gate.id} needs a missing-tool message for ${dep.tool}`,
    );
    if (dep.tool === "node_modules") {
      assert.ok(dep.path, `${gate.id} needs a path for node_modules`);
    }
  }
}

/**
 * @param {import("../gates.js").Gate} gate
 * @returns {void}
 */
function assertGateFailure(gate) {
  assert.ok(gate.failure.message, `${gate.id} needs a failure message`);
  assert.ok(
    Array.isArray(gate.failure.hints) && gate.failure.hints.length > 0,
    `${gate.id} needs failure hints`,
  );
  for (const hint of gate.failure.hints) {
    assert.ok(hint.label && hint.text, `${gate.id} has an empty hint`);
  }
}

/**
 * @param {import("../gates.js").Gate} gate
 * @returns {void}
 */
function assertGateProbe(gate) {
  if (!gate.probe) {
    return;
  }
  assert.ok(Array.isArray(gate.probe.args), `${gate.id} probe needs args`);
  assert.equal(
    typeof gate.probe.skipStatus,
    "number",
    `${gate.id} probe needs skipStatus`,
  );
  assert.ok(gate.probe.failure.message, `${gate.id} probe needs failure`);
}

/**
 * @param {import("../gates.js").Gate} gate
 * @returns {void}
 */
function assertGateFields(gate) {
  assert.ok(gate.script, `${gate.id} needs a package script`);
  assert.ok(
    Array.isArray(gate.paths) && gate.paths.length > 0,
    `${gate.id} needs staged path globs`,
  );
  assert.ok(
    Array.isArray(gate.deps) && gate.deps.length > 0,
    `${gate.id} needs its tool dependencies`,
  );
  assertGateDeps(gate);
  assertGateFailure(gate);
  assertGateProbe(gate);
}

void test("gate manifest entries have the fields the runner needs", () => {
  const ids = new Set();
  for (const gate of GATES) {
    assert.ok(gate.id, "every gate needs an id");
    assert.ok(!ids.has(gate.id), `duplicate gate id: ${gate.id}`);
    ids.add(gate.id);
    assertGateFields(gate);
  }
});

void test("every script referenced by a gate exists in package.json", () => {
  for (const gate of GATES) {
    assert.ok(
      Object.hasOwn(scripts, gate.script),
      `${gate.id} references missing script ${gate.script}`,
    );
  }
});

void test("every leaf lint, test, or gate script is covered or exempt", () => {
  const covered = new Set(GATES.map((gate) => gate.script));
  for (const name of prePushScripts()) {
    covered.add(name);
  }
  {
    const exempt = new Set(SCRIPT_EXEMPTIONS.map(({ script }) => script)),
      uncovered = leafScripts().filter(
        (name) => !covered.has(name) && !exempt.has(name),
      );
    assert.deepEqual(
      uncovered,
      [],
      `uncovered lint/test/gate scripts: ${uncovered.join(", ")}`,
    );
  }
});

void test("every script exemption names a script and a reason", () => {
  const leaves = new Set(leafScripts());
  for (const { script, reason } of SCRIPT_EXEMPTIONS) {
    assert.ok(
      Object.hasOwn(scripts, script),
      `exemption names missing script ${script}`,
    );
    assert.ok(leaves.has(script), `exemption is not a leaf script: ${script}`);
    assert.ok(
      typeof reason === "string" && reason.trim().length > 0,
      `exemption for ${script} needs a reason`,
    );
  }
});

void test("every commit gate has a gate-drill case", () => {
  const gates = new Map(GATES.map((gate) => [gate.id, gate])),
    covered = new Set();
  for (const item of CASES) {
    assert.ok(
      gates.has(item.gate),
      `gate-drill case ${item.name} targets unknown gate ${item.gate}`,
    );
    covered.add(item.gate);
  }
  {
    const missing = [...gates.keys()].filter((id) => !covered.has(id));
    assert.deepEqual(
      missing,
      [],
      `commit gates without a gate-drill case: ${missing.join(", ")}`,
    );
  }
});

void test("gate-drill refusal cases name their gate failure message", () => {
  const gates = new Map(GATES.map((gate) => [gate.id, gate]));
  for (const item of CASES) {
    if (item.expected === "pass") {
      continue;
    }
    const gate = gates.get(item.gate);
    assert.ok(gate, `gate-drill case ${item.name} targets unknown gate`);
    assert.equal(
      item.expect,
      `pre-commit: ${gate.failure.message.split(";", 1)[0]}`,
      `${item.name} should expect the ${item.gate} failure line`,
    );
  }
});
