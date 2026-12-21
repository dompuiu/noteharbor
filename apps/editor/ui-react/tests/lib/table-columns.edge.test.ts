import { describe, expect, test } from "vitest";
import fixturesModule from "../support/fixtures";
import tableColumnsModule from "../../src/lib/table-columns";

let { columnSearchMatches, dataColumns, gradeTier, parseDenominationValue } =
    tableColumnsModule,
  { makeNote } = fixturesModule;

const LONG_DENOMINATION_DIGITS = 400;

describe("tableColumns edge cases", () => {
  test("denomination parsing and grade tiers handle unreadable values", () => {
    expect.hasAssertions();
    expect(
      parseDenominationValue("9".repeat(LONG_DENOMINATION_DIGITS)),
    ).toBeUndefined();
    expect(parseDenominationValue("not a number")).toBeUndefined();
    expect(gradeTier("")).toBe("none");
    expect(gradeTier("65")).toBe("unc");
  });

  test("columnSearchMatches rejects a blank needle", () => {
    expect.hasAssertions();

    const column = dataColumns.find((entry) => entry.key === "denomination")!;

    expect(
      columnSearchMatches(makeNote({ denomination: "20 lei" }), column, " "),
    ).toBe(false);
  });
});
