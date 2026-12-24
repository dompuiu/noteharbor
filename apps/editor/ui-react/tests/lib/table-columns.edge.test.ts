import { describe, expect, test } from "vitest";
import fixturesModule from "../support/fixtures";
import tableColumnsModule from "../../src/lib/table-columns";

const { columnSearchMatches, dataColumns, gradeTier, parseDenominationValue } =
    tableColumnsModule,
  { makeNote } = fixturesModule,
  LONG_DENOMINATION_DIGITS = 400,
  requireColumn = function requireColumn(
    key: string,
  ): (typeof dataColumns)[number] {
    const column = dataColumns.find((entry) => entry.key === key);

    if (column === undefined) {
      throw new Error(`Expected the ${key} column to exist.`);
    }
    return column;
  },
  registerDenominationEdgeTest = function registerDenominationEdgeTest(): void {
    test("denomination parsing and grade tiers handle unreadable values", () => {
      expect.hasAssertions();
      expect(
        parseDenominationValue("9".repeat(LONG_DENOMINATION_DIGITS)),
      ).toBeUndefined();
      expect(parseDenominationValue("not a number")).toBeUndefined();
      expect(gradeTier("")).toBe("none");
      expect(gradeTier("65")).toBe("unc");
    });
  },
  registerBlankNeedleTest = function registerBlankNeedleTest(): void {
    test("columnSearchMatches rejects a blank needle", () => {
      expect.hasAssertions();

      const column = requireColumn("denomination");

      expect(
        columnSearchMatches(makeNote({ denomination: "20 lei" }), column, " "),
      ).toBe(false);
    });
  };

describe("tableColumns edge cases", () => {
  registerDenominationEdgeTest();
  registerBlankNeedleTest();
});
