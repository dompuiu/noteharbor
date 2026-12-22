// Keep the commit gate manifest honest: every script a gate runs exists in
// `package.json`, and every leaf lint, test, or gate script is covered by a gate,
// The pre-push hook, or a written exemption.
import { describe, expect, test } from "vitest";
import CASES from "../gate-drill.js";
import gates from "../gates.js";
import nodePath from "node:path";
import { readFileSync } from "node:fs";

const functions = {
    /**
    @param {import("../gates.js").Gate} gate
    @returns {void}
    */
    assertGateDependencies: function assertGateDependencies(gate) {
      for (const dependency of gate.deps) {
        expect(Boolean(TOOL_KINDS.has(dependency.tool))).toBe(true);
        expect(Boolean(dependency.missing.message)).toBe(true);

        if (dependency.tool === "node_modules") {
          expect(Boolean(dependency.path)).toBe(true);
        }
      }
    },
    /**
    @param {import("../gates.js").Gate} gate
    @returns {void}
    */
    assertGateFailure: function assertGateFailure(gate) {
      expect(Boolean(gate.failure.message)).toBe(true);
      expect(
        Boolean(
          Array.isArray(gate.failure.hints) && gate.failure.hints.length > 0,
        ),
      ).toBe(true);

      for (const hint of gate.failure.hints) {
        expect(Boolean(hint.label && hint.text)).toBe(true);
      }
    },
    /**
    @param {import("../gates.js").Gate} gate
    @returns {void}
    */
    assertGateFields: function assertGateFields(gate) {
      expect(Boolean(gate.script)).toBe(true);
      expect(Boolean(Array.isArray(gate.paths) && gate.paths.length > 0)).toBe(
        true,
      );
      expect(Boolean(Array.isArray(gate.deps) && gate.deps.length > 0)).toBe(
        true,
      );

      assertGateDependencies(gate);
      assertGateFailure(gate);
      assertGateProbe(gate);
    },
    /**
    @param {import("../gates.js").Gate} gate
    @returns {void}
    */
    assertGateProbe: function assertGateProbe(gate) {
      if (!gate.probe) {
        return;
      }

      expect(Boolean(Array.isArray(gate.probe.args))).toBe(true);
      expect(gate.probe.skipStatus).toBeTypeOf("number");
      expect(Boolean(gate.probe.failure.message)).toBe(true);
    },
    /**
    @param {unknown} value
    @returns {boolean}
    */
    hasText: function hasText(value) {
      return typeof value === "string" && value.trim().length > 0;
    },
    leafScripts: function leafScripts() {
      return Object.entries(scripts)
        .filter(([name]) => SCRIPT_PREFIX.test(name))
        .filter(([, command]) => !AGGREGATE_RUN.test(command))
        .map(([name]) => name);
    },
    prePushScripts: function prePushScripts() {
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
    },
    /**
    @param {Map<string, import("../gates.js").Gate>} gates
    @param {string} gateId
    @param {string} caseName
    @returns {import("../gates.js").Gate}
    */
    requireGate: function requireGate(gates, gateId, caseName) {
      const gate = gates.get(gateId);
      if (!gate) {
        throw new Error(`gate-drill case ${caseName} targets unknown gate`);
      }
      return gate;
    },
  },
  {
    assertGateDependencies,
    assertGateFailure,
    assertGateFields,
    assertGateProbe,
    hasText,
    leafScripts,
    prePushScripts,
    requireGate,
  } = functions,
  { GATES, SCRIPT_EXEMPTIONS, TOOL_KINDS } = gates,
  { resolve } = nodePath,
  ROOT = resolve(import.meta.dirname, "../.."),
  { scripts } = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")),
  prePushHook = readFileSync(resolve(ROOT, ".githooks/pre-push"), "utf8"),
  SCRIPT_PREFIX = /^(?:lint|test|gate)(?::|$)/,
  AGGREGATE_RUN = /\b(?:npm|pnpm)\s+run\s+[\w:-]+/,
  PRE_PUSH_COMMAND =
    /^(?:(?:if|then|elif|else)\s+|&&\s*|\|\|\s*)?pnpm\s+(?:run\s+)?(?<script>[A-Za-z][\w:-]*)/;

describe("gate manifest", () => {
  test("gate manifest entries have the fields the runner needs", () => {
    expect.hasAssertions();

    const ids = new Set();
    for (const gate of GATES) {
      expect(Boolean(gate.id)).toBe(true);
      expect(!ids.has(gate.id)).toBe(true);

      ids.add(gate.id);
      assertGateFields(gate);
    }
  });

  test("every script referenced by a gate exists in package.json", () => {
    expect.hasAssertions();

    for (const gate of GATES) {
      expect(Boolean(Object.hasOwn(scripts, gate.script))).toBe(true);
    }
  });

  test("every leaf lint, test, or gate script is covered or exempt", () => {
    expect.hasAssertions();

    const covered = new Set(GATES.map((gate) => gate.script));
    for (const name of prePushScripts()) {
      covered.add(name);
    }
    {
      const exempt = new Set(SCRIPT_EXEMPTIONS.map(({ script }) => script)),
        uncovered = leafScripts()
          .filter((name) => !covered.has(name))
          .filter((name) => !exempt.has(name));

      expect(
        uncovered,
        `uncovered lint/test/gate scripts: ${uncovered.join(", ")}`,
      ).toStrictEqual([]);
    }
  });

  test("every script exemption names a script and a reason", () => {
    expect.hasAssertions();

    const leaves = new Set(leafScripts());
    for (const { script, reason } of SCRIPT_EXEMPTIONS) {
      expect(Boolean(Object.hasOwn(scripts, script))).toBe(true);
      expect(leaves.has(script)).toBe(true);
      expect(hasText(reason)).toBe(true);
    }
  });

  test("every commit gate has a gate-drill case", () => {
    expect.hasAssertions();

    const gates = new Map(GATES.map((gate) => [gate.id, gate])),
      covered = new Set();
    for (const item of CASES) {
      expect(gates.has(item.gate)).toBe(true);

      covered.add(item.gate);
    }
    {
      const missing = gates
        .keys()
        .filter((id) => !covered.has(id))
        .toArray();

      expect(
        missing,
        `commit gates without a gate-drill case: ${missing.join(", ")}`,
      ).toStrictEqual([]);
    }
  });

  test("gate-drill refusal cases name their gate failure message", () => {
    expect.hasAssertions();

    const gates = new Map(GATES.map((gate) => [gate.id, gate])),
      refusalCases = CASES.filter((item) => item.expected !== "pass");
    for (const item of refusalCases) {
      const gate = requireGate(gates, item.gate, item.name);

      expect(
        item.expect,
        `${item.name} should expect the ${item.gate} failure line`,
      ).toBe(`pre-commit: ${gate.failure.message.split(";", 1)[0]}`);
    }
  });
});
