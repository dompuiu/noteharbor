import { describe, expect, test } from "vitest";
import fixturesModule from "../support/fixtures";
import tableColumnsModule from "../../src/lib/table-columns";

const { makeNote } = fixturesModule,
  { matchesSearchQuery, normalizeDenominationFilterValue, searchColumnKeys } =
    tableColumnsModule;

describe("matchesSearchQuery", () => {
  const searchNote = makeNote({
    catalog_number: "Fr. 2300",
    denomination: "Two Dollars",
    display_order: 7,
    grade: "65 EPQ",
    grading_company: "PMG",
    id: 7,
    issue_date: "1917",
    serial: "SER-9001",
    tags: [
      { id: 1, name: "star note" },
      { id: 2, name: "large size" },
    ],
  });

  test("searches every data column and tag names", () => {
    expect.hasAssertions();
    expect(searchColumnKeys).toStrictEqual([
      "catalog_number",
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "serial",
      "tags",
    ]);

    for (const query of [
      "9001",
      "2300",
      "two dollars",
      "pmg",
      "65 epq",
      "1917",
      "STAR NOTE",
    ]) {
      expect(matchesSearchQuery(searchNote, query)).toBe(true);
    }
  });

  test("is case-insensitive and substring-based", () => {
    expect.hasAssertions();
    expect(matchesSearchQuery(searchNote, "fr. 2300")).toBe(true);
    expect(matchesSearchQuery(searchNote, "2300")).toBe(true);
    expect(matchesSearchQuery(searchNote, "  2300  ")).toBe(true);
  });

  test("rejects a note that matches none of the fields", () => {
    expect.hasAssertions();
    expect(matchesSearchQuery(searchNote, "silver certificate")).toBe(false);
  });

  test("does not match missing fields as the string undefined", () => {
    expect.hasAssertions();

    const note = makeNote({
      catalog_number: undefined,
      denomination: undefined,
      grade: undefined,
      grading_company: undefined,
      issue_date: undefined,
      serial: undefined,
      tags: [],
    });

    expect(matchesSearchQuery(note, "undefined")).toBe(false);
  });

  test("normalises the denomination so 1000 finds a stored $1,000", () => {
    expect.hasAssertions();

    const note = { ...searchNote, denomination: "$1,000" };

    expect(matchesSearchQuery(note, "1000")).toBe(true);
    expect(matchesSearchQuery(note, "1,000")).toBe(true);
    expect(matchesSearchQuery(note, "$1,000")).toBe(true);
    expect(matchesSearchQuery(note, "1000.50")).toBe(false);
  });

  test("an empty query keeps every note", () => {
    expect.hasAssertions();
    expect(matchesSearchQuery(searchNote, "")).toBe(true);
    // eslint-disable-next-line eslint/no-magic-numbers -- Fixed-width blank input.
    expect(matchesSearchQuery(searchNote, " ".repeat(3))).toBe(true);
    expect(matchesSearchQuery(searchNote)).toBe(true);
  });

  test("matches tag names without matching tag ids", () => {
    expect.hasAssertions();
    expect(matchesSearchQuery(searchNote, "star")).toBe(true);
    expect(matchesSearchQuery(searchNote, "large size")).toBe(true);
    expect(matchesSearchQuery(searchNote, "1,2")).toBe(false);
  });
});

describe("normalizeDenominationFilterValue", () => {
  test("adds the thousands separators the stored values carry", () => {
    expect.hasAssertions();
    expect(normalizeDenominationFilterValue("2300")).toBe("2,300");
    expect(normalizeDenominationFilterValue("1234567.50")).toBe("1,234,567.50");
    expect(normalizeDenominationFilterValue(" 1000 ")).toBe("1,000");
  });

  test("leaves values it cannot normalise alone", () => {
    expect.hasAssertions();
    expect(normalizeDenominationFilterValue("$5")).toBe("$5");
    expect(normalizeDenominationFilterValue("")).toBe("");
    expect(normalizeDenominationFilterValue()).toBe("");
  });
});
