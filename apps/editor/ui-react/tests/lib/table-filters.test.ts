import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import tableFiltersModule from "../../src/lib/table-filters";

const {
    appendConditions,
    commitConditions,
    conditionIdentity,
    makeCondition,
    parseFilterInput,
  } = tableFiltersModule,
  RANGE_END = 8,
  VALUE_CAP = 100,
  values = function values(
    field: DomainTypes.FilterField,
    raw: unknown,
    options?: Parameters<typeof parseFilterInput>[2],
  ): readonly string[] {
    return parseFilterInput(field, raw, options).conditions.map((condition) => {
      let text = "";
      if (condition.negated) {
        text = "!";
      }
      return `${text}${condition.value}`;
    });
  },
  seq = function seq(
    prefix: string,
    from: number,
    to: number,
  ): readonly string[] {
    return Array.from(
      { length: to - from + 1 },
      (_, index) => `${prefix}${from + index}`,
    );
  },
  chip = function chip(
    field: DomainTypes.FilterField,
    value: string,
    isNegated = false,
  ): DomainTypes.FilterCondition {
    return makeCondition(field, value, isNegated);
  },
  identities = function identities(
    conditions: readonly DomainTypes.FilterCondition[],
  ): readonly string[] {
    return conditions.map((condition) => conditionIdentity(condition));
  };

describe("range expansion", () => {
  test("a numeric range becomes one chip per value", () => {
    expect.hasAssertions();
    expect(values("catalog_number", "22-25")).toStrictEqual([
      "22",
      "23",
      "24",
      "25",
    ]);
  });

  test.each(["M1-M8", "M1-8"])("%s keeps the prefix on every value", (raw) => {
    expect.hasAssertions();
    expect(values("catalog_number", raw)).toStrictEqual(seq("M", 1, RANGE_END));
  });

  test("a descending pair swaps", () => {
    expect.hasAssertions();
    expect(values("catalog_number", "25-22")).toStrictEqual([
      "22",
      "23",
      "24",
      "25",
    ]);
  });

  test("zero padding is kept", () => {
    expect.hasAssertions();
    expect(values("catalog_number", "M01-M03")).toStrictEqual([
      "M01",
      "M02",
      "M03",
    ]);
  });

  test("one padded side pads the other to the wider width", () => {
    expect.hasAssertions();
    expect(values("catalog_number", "M01-3")).toStrictEqual([
      "M01",
      "M02",
      "M03",
    ]);
  });

  test("a range rides beside comma-separated values", () => {
    expect.hasAssertions();
    expect(values("grade", "65, 67-69")).toStrictEqual([
      "65",
      "67",
      "68",
      "69",
    ]);
  });
});

describe("literal fallbacks", () => {
  test.each([
    ["22a-25", ["22a-25"]],
    ["1-2-3", ["1-2-3"]],
    ["Fr. 2300", ["Fr. 2300"]],
    ["12/21/1938", ["12/21/1938"]],
    ["1-M8", ["1-M8"]],
    ["-5", ["-5"]],
    ["1-", ["1-"]],
  ])(
    "%s stays one literal value",
    (raw: string, expected: readonly string[]) => {
      expect.hasAssertions();
      expect(values("catalog_number", raw)).toStrictEqual(expected);
    },
  );

  test("a caller that cannot refuse gets the text verbatim", () => {
    expect.hasAssertions();
    expect(
      values("catalog_number", "1-500", { expandRanges: false }),
    ).toStrictEqual(["1-500"]);
  });
});

describe("negation", () => {
  test("! applies to every value of the range", () => {
    expect.hasAssertions();
    expect(values("catalog_number", "!M1-M3")).toStrictEqual([
      "!M1",
      "!M2",
      "!M3",
    ]);
  });
});

describe("dedupe", () => {
  test("a value already in the range is not added twice", () => {
    expect.hasAssertions();
    expect(values("catalog_number", "M1-M3, M2")).toStrictEqual([
      "M1",
      "M2",
      "M3",
    ]);
  });

  test("dedupe is case-insensitive", () => {
    expect.hasAssertions();
    expect(values("catalog_number", "M1-M2, m2")).toStrictEqual(["M1", "M2"]);
  });

  test("appending keeps the chips already in the rail", () => {
    expect.hasAssertions();

    const current = [makeCondition("grade", "PMG")],
      incoming = [
        makeCondition("grade", "pmg"),
        makeCondition("grade", "PCGS"),
      ];

    expect(
      appendConditions(current, incoming).map((item) => item.value),
    ).toStrictEqual(["PMG", "PCGS"]);
  });
});

describe("commit modes", () => {
  test("replace clears every field's chips", () => {
    expect.hasAssertions();

    const current = [
        chip("grading_company", "PMG"),
        chip("catalog_number", "22"),
        chip("tags", "2 digits"),
      ],
      incoming = parseFilterInput("catalog_number", "23").conditions;

    expect(
      identities(commitConditions(current, incoming, "replace")),
    ).toStrictEqual(["catalog_number:23"]);
  });

  test("replace drops every field, including a negated chip", () => {
    expect.hasAssertions();

    const current = [
        chip("catalog_number", "22"),
        chip("grading_company", "PMG"),
        chip("grading_company", "PCGS", true),
      ],
      incoming = parseFilterInput("grading_company", "!PCGS").conditions;

    expect(
      identities(commitConditions(current, incoming, "replace")),
    ).toStrictEqual(["grading_company:!pcgs"]);
  });

  test("add keeps the field's existing chips", () => {
    expect.hasAssertions();

    const current = [chip("catalog_number", "22")],
      incoming = parseFilterInput("catalog_number", "23").conditions;

    expect(
      identities(commitConditions(current, incoming, "add")),
    ).toStrictEqual(["catalog_number:22", "catalog_number:23"]);
  });
});

describe("the 100 value cap", () => {
  test("a range of exactly 100 values commits", () => {
    expect.hasAssertions();

    const parsed = parseFilterInput("catalog_number", "1-100");

    expect(parsed.tooWide).toBe(false);
    expect(parsed.conditions).toHaveLength(VALUE_CAP);
  });

  test("a wider range refuses the whole commit", () => {
    expect.hasAssertions();
    expect(parseFilterInput("catalog_number", "1-101, M1")).toStrictEqual({
      conditions: [],
      tooWide: true,
    });
  });

  test("a wide numeric range is refused rather than read literally", () => {
    expect.hasAssertions();
    expect(parseFilterInput("serial", "1000-2000").tooWide).toBe(true);
  });
});

describe("parseFilterInput", () => {
  test("an empty input parses to nothing", () => {
    expect.hasAssertions();
    expect(parseFilterInput("tags", "  ,  ")).toStrictEqual({
      conditions: [],
      tooWide: false,
    });
  });
});
