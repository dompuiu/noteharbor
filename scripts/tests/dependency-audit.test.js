// Keep the dependency scripts, gate hint, and Knip ignore honest and connected.
import { describe, expect, test } from "vitest";
import gates from "../gates.js";
import nodePath from "node:path";
import { readFileSync } from "node:fs";

const { GATES } = gates,
  { resolve } = nodePath,
  ROOT = resolve(import.meta.dirname, "../.."),
  readScripts = () => {
    const parsed = /** @type {unknown} */ (
        JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8"))
      ),
      hasScripts =
        typeof parsed === "object" &&
        parsed !== null &&
        "scripts" in parsed &&
        typeof parsed.scripts === "object" &&
        parsed.scripts !== null;
    if (!hasScripts) {
      throw new TypeError("package.json has no scripts object");
    }
    return /** @type {Record<string, string>} */ (parsed.scripts);
  };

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
