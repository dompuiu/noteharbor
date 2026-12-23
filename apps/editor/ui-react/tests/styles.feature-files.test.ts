import { describe, expect, test } from "vitest";
import path from "node:path";
import { readFileSync } from "node:fs";
import stylesSupport from "./styles-support";

const { STYLE_FILES, braceDepth } = stylesSupport;

// Vite dev serves each CSS module on its own, so a file that ends inside a
// Selector loses that rule in the browser while the production build still
// Concatenates it. Check every file closes its last top-level rule.
describe("style feature files", () => {
  test("each file ends a complete rule and balances its braces", () => {
    expect.hasAssertions();

    for (const file of STYLE_FILES) {
      const source = readFileSync(
        path.join(process.cwd(), "src", "styles", file),
        "utf8",
      );

      expect(source.trimEnd().endsWith("}"), file).toBe(true);
      expect(braceDepth(source), file).toBe(0);
    }
  });
});
