// Keep the dependency scripts, gate hint, and Knip ignore honest and connected.
import { describe, expect, test } from "vitest";
import gates from "../gates.js";
import nodePath from "node:path";
import packageScriptsSupport from "./package-scripts-support.js";
import { readFileSync } from "node:fs";

const { readScripts } = packageScriptsSupport,
  { GATES } = gates,
  { resolve } = nodePath,
  ROOT = resolve(import.meta.dirname, "../..");

describe("dependency update and gate", () => {
  test("update:deps fetches Cargo crates for the offline dependency gate", () => {
    expect.hasAssertions();

    const script = readScripts()["update:deps"];

    expect(script).toMatch(/ && cargo fetch$/);
  });

  test("the Rust dependency gate hints how to populate the offline cache", () => {
    expect.hasAssertions();

    const gate = GATES.find(({ id }) => id === "lint:editor:rust:deps");

    expect(gate?.failure.hints).toContainEqual({
      label: "Fetch",
      text: "cargo fetch",
    });
  });
});

describe("dependency audit scripts", () => {
  test("audit:deps runs the Rust and Flutter unused-dependency checks", () => {
    expect.hasAssertions();

    const scripts = readScripts();

    expect(scripts["audit:deps"]).toBe(
      "pnpm run audit:deps:rust && pnpm run audit:deps:viewer",
    );
    expect(scripts["audit:deps:rust"]).toContain("cargo machete");
    expect(scripts["audit:deps:viewer"]).toContain("dependency_validator");
  });
});

describe("knip dependency ignore", () => {
  test("knip ignores stylelint-config-standard with a written reason", () => {
    expect.hasAssertions();

    const config = readFileSync(resolve(ROOT, "knip.jsonc"), "utf8");

    expect(config).toContain('"stylelint-config-standard"');
    expect(config).toContain("scripts/stylelint-config.js");
  });
});
