import { describe, expect, test } from "vitest";
import tableColumnsModule from "../../src/lib/table-columns";

const { parseDenominationValue, parseGradeValue, parseNoteDate } =
    tableColumnsModule,
  DATE_JAN_1_1917 = 19_170_101,
  DATE_DEC_21_1938 = 19_381_221,
  DATE_MAY_13_1893 = 18_930_513,
  DENOMINATION_1000_LEI = 100_000,
  DENOMINATION_100_LEI = 10_000,
  GRADE_66 = 66,
  GRADE_65 = 65,
  GRADE_63 = 63,
  GRADE_58 = 58,
  // The printed text is what the collector reads; these values are what the
  // Table orders on. A column that reads as a date or a number must never be
  // Sorted as a string: `1917` and `01/01/1917` are the same year, and
  // `1,000 Lei` is ten times `100 Lei`, not a word beginning with "1,0".
  numberOrFail = function numberOrFail(value: number | undefined): number {
    if (value === undefined) {
      throw new Error("Expected a sort value");
    }

    return value;
  },
  registerNoteDateFormatTests = function registerNoteDateFormatTests(): void {
    test("reads the stored month-first dates", () => {
      expect.hasAssertions();
      expect(parseNoteDate("01/01/1917")).toBe(DATE_JAN_1_1917);
      expect(parseNoteDate("12/21/1938")).toBe(DATE_DEC_21_1938);
      expect(parseNoteDate("05/13/1893")).toBe(DATE_MAY_13_1893);
    });

    test("places a year-only value at the start of that year", () => {
      expect.hasAssertions();
      expect(parseNoteDate("1917")).toBe(DATE_JAN_1_1917);
      expect(numberOrFail(parseNoteDate("1917"))).toBeLessThan(
        numberOrFail(parseNoteDate("12/21/1917")),
      );
    });
  },
  registerNoteDateEdgeTests = function registerNoteDateEdgeTests(): void {
    test("accepts ISO dates", () => {
      expect.hasAssertions();
      expect(parseNoteDate("1938-12-21")).toBe(DATE_DEC_21_1938);
    });

    test("returns undefined for what it cannot read", () => {
      expect.hasAssertions();
      expect(parseNoteDate("")).toBeUndefined();
      expect(parseNoteDate("circa 1917")).toBeUndefined();
      expect(parseNoteDate("13/45/1917")).toBeUndefined();
      expect(parseNoteDate()).toBeUndefined();
    });
  },
  registerDenominationOrderTest =
    function registerDenominationOrderTest(): void {
      test("compares denominations in the same unit", () => {
        expect.hasAssertions();

        // Bani are a hundredth of a leu: comparing printed amounts alone would
        // Put 25 Bani above 1 Leu.
        const ascending = ["25 Bani", "1 Leu", "5 Lei", "100 Lei", "1,000 Lei"],
          values = ascending
            .map((rawValue) => parseDenominationValue(rawValue))
            .map((value) => numberOrFail(value)),
          sortedValues = [...values];
        sortedValues.sort((left, right) => left - right);

        expect(values).toStrictEqual(sortedValues);
      });
    },
  registerDenominationEdgeTests =
    function registerDenominationEdgeTests(): void {
      test("reads a thousands separator as a thousands separator", () => {
        expect.hasAssertions();
        expect(parseDenominationValue("1,000 Lei")).toBe(DENOMINATION_1000_LEI);
        expect(parseDenominationValue("100 Lei")).toBe(DENOMINATION_100_LEI);
      });

      test("returns undefined for something that is not a denomination", () => {
        expect.hasAssertions();
        expect(parseDenominationValue("")).toBeUndefined();
        expect(parseDenominationValue("Uncut sheet")).toBeUndefined();
      });
    },
  registerGradeTests = function registerGradeTests(): void {
    test("reads the numeric part of a grade", () => {
      expect.hasAssertions();
      expect(parseGradeValue("66 EPQ")).toBe(GRADE_66);
      expect(parseGradeValue("65")).toBe(GRADE_65);
      expect(parseGradeValue("Choice UNC 63")).toBe(GRADE_63);
      expect(parseGradeValue("58 EPQ")).toBe(GRADE_58);
    });

    test("returns undefined when a grade carries no number", () => {
      expect.hasAssertions();
      expect(parseGradeValue("")).toBeUndefined();
      expect(parseGradeValue("Uncirculated")).toBeUndefined();
    });
  };

describe("parseNoteDate", () => {
  registerNoteDateFormatTests();
  registerNoteDateEdgeTests();
});

describe("parseDenominationValue", () => {
  registerDenominationOrderTest();
  registerDenominationEdgeTests();
});

describe("parseGradeValue", () => {
  registerGradeTests();
});
