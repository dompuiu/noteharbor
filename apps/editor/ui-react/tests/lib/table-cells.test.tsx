import { describe, expect, test } from "vitest";
import type { ReactElement } from "react";
import tableCellsModule from "../../src/lib/table-cells";

type MarkElement = Readonly<
  Readonly<Readonly<ReactElement<{ readonly children?: LockedReactNode }>>>
>;

const { compileHighlightTerms, highlightTerms } = tableCellsModule,
  markElements = function markElements(
    node: LockedReactNode,
  ): readonly MarkElement[] {
    if (!Array.isArray(node)) {
      throw new TypeError("expected highlighted parts");
    }

    return node.filter((part: unknown): part is MarkElement => {
      const isReturnValue =
        typeof part === "object" &&
        part !== null &&
        "type" in part &&
        part.type === "mark";
      return isReturnValue;
    });
  },
  registerCompilationTest = function registerCompilationTest(): void {
    test("one query compiles one pattern for every cell that marks it", () => {
      expect.hasAssertions();

      const terms = ["silver", "proof"],
        compiled = compileHighlightTerms(terms),
        cells = Array.from({ length: 200 }, (_, index) => `NOTE-${index}`);

      for (const cell of cells) {
        void highlightTerms(cell, terms);
      }

      // Same matcher object, so no cell recompiled the query.
      expect(compileHighlightTerms([...terms])).toBe(compiled);
    });
  },
  registerEmptyTermsTest = function registerEmptyTermsTest(): void {
    test("empty marks short-circuit without compiling a pattern", () => {
      expect.hasAssertions();
      expect(compileHighlightTerms([])).toBeUndefined();
      expect(compileHighlightTerms()).toBeUndefined();
      expect(highlightTerms("NOTE-1", [])).toBe("NOTE-1");
      expect(highlightTerms("NOTE-1")).toBe("NOTE-1");
    });
  },
  registerMarkingTests = function registerMarkingTests(): void {
    test("marks every matching term, longest first and case-insensitively", () => {
      expect.hasAssertions();

      const markedParts = markElements(
        highlightTerms("Silver Proof silver", ["silver", "proof"]),
      );

      expect(markedParts.map((part) => part.props.children)).toStrictEqual([
        "Silver",
        "Proof",
        "silver",
      ]);
    });
  },
  registerPunctuationAndPlainTests =
    function registerPunctuationAndPlainTests(): void {
      test("a term with regex punctuation is matched literally", () => {
        expect.hasAssertions();

        const markedParts = markElements(
          highlightTerms("A.1773 0862", ["A.1773"]),
        );

        expect(markedParts).toHaveLength(1);
        expect(markedParts[0].props.children).toBe("A.1773");
      });

      test("a cell with no match comes back as its plain text", () => {
        expect.hasAssertions();
        expect(highlightTerms("PMG 66", ["PCGS"])).toBe("PMG 66");
      });
    };

// The table marks the terms a row matched in every cell of every row, so the
// Pattern has to be built once per query rather than once per cell.
describe("highlight terms", () => {
  registerCompilationTest();
  registerEmptyTermsTest();
  registerMarkingTests();
  registerPunctuationAndPlainTests();
});
