/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Table column and filter model tests share fixtures and assertions. */
import { describe, expect, test } from "vitest";
import fixturesModule from "./support/fixtures";
import tableColumnsModule from "../src/lib/table-columns";
import tableFilterChipsModule from "../src/lib/table-filter-chips";
import tableFiltersModule from "../src/lib/table-filters";
import tableFindMatchesModule from "../src/lib/table-find-matches";

const EXPECTED_DECEMBER_DATE = 20_241_231,
  EXPECTED_DENOMINATION_LEI = 123_450,
  EXPECTED_DENOMINATION_LEU = 50_000,
  EXPECTED_DENOMINATION_PLAIN = 20,
  EXPECTED_GRADE = 65,
  EXPECTED_MARCH_DATE = 20_240_305,
  EXPECTED_YEAR_DATE = 20_240_101,
  EMPTY_TEXT_VALUES: readonly (string | undefined)[] = [],
  LAYOUT_RESERVED = 14,
  LAYOUT_TABLE_WIDTH = 1400,
  LONG_NUMBER_LENGTH = 400,
  ACTIONS_WIDTH = 54,
  CHIP_PLAN_MIN_WIDTH = 41,
  CHIP_PLAN_NARROW_WIDTH = 260,
  CHIP_PLAN_WIDTH = 100,
  CHIP_PLAN_WIDE_WIDTH = 10_000,
  CHIP_VISIBLE_COUNT = 3,
  EMPTY_LAYOUT_WIDTH = 800,
  REORDER_WIDTH = 24,
  SELECTION_WIDTH = 44,
  UNWEIGHTED_COLUMN_WIDTH = 200,
  UNWEIGHTED_TABLE_WIDTH = 400,
  {
    columnSearchMatches,
    columnsVisibleIn,
    compileSearchQuery,
    dataColumns,
    doesMatchCompiledSearchQuery,
    filterColumnKeys,
    firstPinnedEndKey,
    getTableColumn,
    gradeTier,
    hideableColumnKeys,
    hideableColumns,
    hideableDataColumns,
    lastStickyKey,
    matchesSearchQuery,
    normalizeDenominationFilterValue,
    noteField,
    parseDenominationValue,
    parseGradeValue,
    parseNoteDate,
    searchColumnKeys,
    searchColumnsFor,
    slideshowFilterKeys,
    sortableColumnKeys,
    stickyOffsets,
    stickyRightOffsets,
    tableColumnWidths,
    tableColumns,
    tagsColumnKey,
    validSortKeys,
  } = tableColumnsModule,
  {
    appendConditions,
    commitConditions,
    conditionIdentity,
    defaultFilterField,
    filterFieldLabel,
    filterPlaceholderFor,
    groupConditions,
    makeCondition,
    maxRangeValues,
    parseFilterInput,
  } = tableFiltersModule,
  { computeFilterChipBudget, computeFilterChipPlan, filterChipUnits } =
    tableFilterChipsModule,
  { resolveCurrentIndex, resolveCurrentMatchId, resolveFindMatches } =
    tableFindMatchesModule,
  { makeNote, makeCondition: makeFixtureCondition } = fixturesModule,
  requiredColumn = function requiredColumn(
    key: string,
  ): NonNullable<ReturnType<typeof getTableColumn>> {
    const column = getTableColumn(key);
    if (!column) {
      throw new Error(`Missing table column: ${key}`);
    }
    return column;
  },
  makeSearchNote = function makeSearchNote(): ReturnType<typeof makeNote> {
    return makeNote({
      catalog_number: "Fr. 2300",
      denomination: "1000 Lei",
      grade: "65",
      issue_date: "2024-03-05",
      serial: "SER-1",
      tags: [
        { id: 1, name: " silver " },
        { id: 2, name: "rare" },
      ],
    });
  },
  chipTuple = function chipTuple(
    unit: ReturnType<typeof filterChipUnits>[number],
  ): readonly [string, number, number, string] {
    return [unit.field, unit.groupIndex, unit.index, unit.label];
  },
  chipConditions = [
    makeFixtureCondition({ field: "serial", value: "1" }),
    makeFixtureCondition({ field: "serial", negated: true, value: "22" }),
    makeFixtureCondition({ field: "tags", value: "silver" }),
  ],
  chipUnits = filterChipUnits(chipConditions),
  findRows = [
    makeNote({ id: 1, serial: "ABC-1" }),
    makeNote({ id: 2, serial: "XYZ-1" }),
  ],
  findSearchColumns = dataColumns,
  invalidFilterFieldLabel = function invalidFilterFieldLabel(): unknown {
    const result: unknown = Reflect.apply(filterFieldLabel, undefined, [
      "issuance",
    ]);
    return result;
  },
  runDateParsingTest = function runDateParsingTest(): void {
    expect(parseNoteDate("2024")).toBe(EXPECTED_YEAR_DATE);
    expect(parseNoteDate("12/31/2024")).toBe(EXPECTED_DECEMBER_DATE);
    expect(parseNoteDate("2024-03-05")).toBe(EXPECTED_MARCH_DATE);
    expect(parseNoteDate("13/01/2024")).toBeUndefined();
    expect(parseNoteDate("01/32/2024")).toBeUndefined();
    expect(parseNoteDate("not a date")).toBeUndefined();
    expect(parseNoteDate(EMPTY_TEXT_VALUES[0])).toBeUndefined();
  },
  runDenominationParsingTest = function runDenominationParsingTest(): void {
    expect(parseDenominationValue("1,234.5 Lei")).toBe(
      EXPECTED_DENOMINATION_LEI,
    );
    expect(parseDenominationValue("500 leu")).toBe(EXPECTED_DENOMINATION_LEU);
    expect(parseDenominationValue("20")).toBe(EXPECTED_DENOMINATION_PLAIN);
    expect(parseDenominationValue("n/a")).toBeUndefined();
    expect(parseDenominationValue(EMPTY_TEXT_VALUES[0])).toBeUndefined();
    expect(
      parseDenominationValue("9".repeat(LONG_NUMBER_LENGTH)),
    ).toBeUndefined();
  },
  runGradeParsingTest = function runGradeParsingTest(): void {
    expect(parseGradeValue("PCGS MS 65")).toBe(EXPECTED_GRADE);
    expect(parseGradeValue("no digit")).toBeUndefined();
    expect(parseGradeValue(EMPTY_TEXT_VALUES[0])).toBeUndefined();
    expect(parseGradeValue("9".repeat(LONG_NUMBER_LENGTH))).toBeUndefined();
    expect(gradeTier("65")).toBe("unc");
    expect(gradeTier("50")).toBe("choice");
    expect(gradeTier("49")).toBe("circulated");
    expect(gradeTier("")).toBe("none");
  },
  runDenominationNormalizationTest =
    function runDenominationNormalizationTest(): void {
      expect(normalizeDenominationFilterValue(" 1000 lei ")).toBe("1,000 lei");
      expect(normalizeDenominationFilterValue("abc")).toBe("abc");
      expect(normalizeDenominationFilterValue("1,2,3")).toBe("123");
      expect(normalizeDenominationFilterValue("1,2.5")).toBe("12.5");
      expect(normalizeDenominationFilterValue("1,234.5")).toBe("1,234.5");
      expect(normalizeDenominationFilterValue("1.5")).toBe("1.5");
      expect(normalizeDenominationFilterValue(EMPTY_TEXT_VALUES[0])).toBe("");
      expect(normalizeDenominationFilterValue("1.5.5")).toBe("1.5.5");
    },
  runSearchMatchingTest = function runSearchMatchingTest(): void {
    const note = makeSearchNote(),
      query = compileSearchQuery("1000 silver", dataColumns);

    expect(doesMatchCompiledSearchQuery(note, query)).toBe(true);
    expect(
      doesMatchCompiledSearchQuery(
        note,
        compileSearchQuery("gold", dataColumns),
      ),
    ).toBe(false);
    expect(matchesSearchQuery(note, "fr.2300", dataColumns)).toBe(false);
    expect(matchesSearchQuery(note, "")).toBe(true);
  },
  runColumnSearchTest = function runColumnSearchTest(): void {
    const note = makeSearchNote();

    expect(
      columnSearchMatches(note, requiredColumn("denomination"), "1,000"),
    ).toBe(true);
    expect(columnSearchMatches(note, requiredColumn("serial"), "")).toBe(false);
    expect(columnSearchMatches(note, requiredColumn("serial"), "ser-1")).toBe(
      true,
    );
    expect(noteField(note, "serial")).toBe("SER-1");
  },
  runColumnVisibilityTest = function runColumnVisibilityTest(): void {
    expect(
      searchColumnsFor(
        hideableDataColumns.slice(0, 2).map((column) => column.key),
      ).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      columnsVisibleIn(tableColumns, ["id", "serial"]).map(
        (column) => column.key,
      ),
    ).toContain("serial");
    expect(
      columnsVisibleIn(
        tableColumns,
        hideableColumns.map((column) => column.key),
      ),
    ).toHaveLength(tableColumns.length);
    expect(getTableColumn("missing")).toBeUndefined();
    expect(getTableColumn("serial")?.label).toBe("Serial");
  },
  runColumnKeyListTest = function runColumnKeyListTest(): void {
    expect(filterColumnKeys).toContain("serial");
    expect(searchColumnKeys).toContain("grade");
    expect(sortableColumnKeys).toContain("id");
    expect(validSortKeys.has("id")).toBe(true);
    expect(slideshowFilterKeys).not.toContain("thumbnail");
    expect(tagsColumnKey).toBe("tags");
    expect(hideableColumnKeys).toHaveLength(hideableColumns.length);
    expect(dataColumns.map((column) => column.key)).not.toContain("actions");
  },
  runColumnWidthTest = function runColumnWidthTest(): void {
    const widths = tableColumnWidths(
        tableColumns,
        LAYOUT_TABLE_WIDTH,
        LAYOUT_RESERVED,
      ),
      emptyFlex = tableColumnWidths(
        tableColumns.filter(
          (column) => column.kind !== "data" || column.width === 0,
        ),
        EMPTY_LAYOUT_WIDTH,
        0,
      );

    expect(widths.reorder).toBe(REORDER_WIDTH);
    expect(widths.selection).toBe(SELECTION_WIDTH);
    expect(widths.serial).toBeGreaterThan(0);
    expect(emptyFlex.actions).toBe(ACTIONS_WIDTH);
  },
  runStickyOffsetTest = function runStickyOffsetTest(): void {
    const widths = tableColumnWidths(
      tableColumns,
      LAYOUT_TABLE_WIDTH,
      LAYOUT_RESERVED,
    );

    expect(lastStickyKey(tableColumns)).toBe("catalog_number");
    expect(firstPinnedEndKey(tableColumns)).toBe("actions");
    expect(stickyOffsets(tableColumns, widths).catalog_number).toBeGreaterThan(
      0,
    );
    expect(stickyRightOffsets(tableColumns, widths).actions).toBe(0);
    expect(
      lastStickyKey(tableColumns.filter((column) => !column.sticky)),
    ).toBeUndefined();
    expect(
      firstPinnedEndKey(tableColumns.filter((column) => column.pin !== "end")),
    ).toBeUndefined();
    expect(stickyOffsets([requiredColumn("catalog_number")], {})).toStrictEqual(
      { catalog_number: 0 },
    );
  },
  runUnweightedWidthTest = function runUnweightedWidthTest(): void {
    const unweighted = tableColumnWidths(
      [
        {
          ...requiredColumn("serial"),
          key: "a",
          width: 0,
        },
        { ...requiredColumn("serial"), key: "b", width: 0 },
      ],
      UNWEIGHTED_TABLE_WIDTH,
      0,
    );

    expect(unweighted.a).toBe(UNWEIGHTED_COLUMN_WIDTH);
    expect(unweighted.b).toBe(UNWEIGHTED_COLUMN_WIDTH);
  },
  runFilterMetadataTest = function runFilterMetadataTest(): void {
    expect(defaultFilterField).toBe("catalog_number");
    expect(filterFieldLabel("all")).toBe("All fields");
    expect(invalidFilterFieldLabel()).toBeUndefined();
    expect(filterPlaceholderFor("all")).toContain("Search every visible field");
    expect(filterPlaceholderFor("serial")).toBe("Filter serial…");
  },
  runConditionCombinationTest = function runConditionCombinationTest(): void {
    const first = makeCondition("serial", "123"),
      second = makeCondition("serial", "124");

    expect(first.id).not.toBe(second.id);
    expect(
      conditionIdentity(
        makeFixtureCondition({ field: "tags", negated: true, value: "Silver" }),
      ),
    ).toBe("tags:!silver");
    expect(
      appendConditions(
        [first],
        [makeFixtureCondition({ field: "serial", value: "123" }), second],
      ),
    ).toHaveLength(2);
    expect(commitConditions([first], [second], "replace")).toStrictEqual([
      second,
    ]);
    expect(commitConditions([first], [second], "add")).toStrictEqual([
      first,
      second,
    ]);
  },
  runFilterInputTokenTest = function runFilterInputTokenTest(): void {
    expect(parseFilterInput("serial", "  ").conditions).toStrictEqual([]);
    expect(parseFilterInput("serial", "!SER-1, SER-2")).toMatchObject({
      conditions: [
        { field: "serial", negated: true, value: "SER-1" },
        { field: "serial", negated: false, value: "SER-2" },
      ],
      tooWide: false,
    });
    expect(
      parseFilterInput("serial", "1-4").conditions.map((entry) => entry.value),
    ).toStrictEqual(["1", "2", "3", "4"]);
    expect(
      parseFilterInput("serial", "004-006").conditions.map(
        (entry) => entry.value,
      ),
    ).toStrictEqual(["004", "005", "006"]);
  },
  runFilterInputRangeTest = function runFilterInputRangeTest(): void {
    expect(
      parseFilterInput("catalog_number", "Fr. 1-Fr. 3").conditions.map(
        (entry) => entry.value,
      ),
    ).toStrictEqual(["Fr. 1", "Fr. 2", "Fr. 3"]);
    expect(
      parseFilterInput("catalog_number", "Fr. 1-Fr. 4", {
        expandRanges: false,
      }).conditions.map((entry) => entry.value),
    ).toStrictEqual(["Fr. 1-Fr. 4"]);
    expect(
      parseFilterInput("serial", "1-2-3").conditions.map(
        (entry) => entry.value,
      ),
    ).toStrictEqual(["1-2-3"]);
    expect(
      parseFilterInput("serial", "A-2").conditions.map((entry) => entry.value),
    ).toStrictEqual(["A-2"]);
    expect(
      parseFilterInput("serial", "A1-B2").conditions.map(
        (entry) => entry.value,
      ),
    ).toStrictEqual(["A1-B2"]);
    expect(
      parseFilterInput("serial", "5-4").conditions.map((entry) => entry.value),
    ).toStrictEqual(["4", "5"]);
    expect(
      parseFilterInput("serial", `1-${String(maxRangeValues + 1)}`),
    ).toStrictEqual({ conditions: [], tooWide: true });
    expect(
      parseFilterInput("serial", EMPTY_TEXT_VALUES[0]).conditions,
    ).toStrictEqual([]);
  },
  runGroupConditionsTest = function runGroupConditionsTest(): void {
    const conditions = [
      makeFixtureCondition({ field: "serial", value: "1" }),
      makeFixtureCondition({ field: "tags", value: "x" }),
      makeFixtureCondition({ field: "serial", value: "2" }),
    ];

    expect(
      groupConditions(conditions).map((group) => group.items.length),
    ).toStrictEqual([2, 1]);
  },
  runChipUnitsTest = function runChipUnitsTest(): void {
    expect(chipUnits.map((unit) => chipTuple(unit))).toStrictEqual([
      ["serial", 0, 0, "Serial"],
      ["serial", 0, 1, "Serial"],
      ["tags", 1, 0, "Tags"],
    ]);
    expect(filterChipUnits([])).toStrictEqual([]);
  },
  runChipPlanFallbackTest = function runChipPlanFallbackTest(): void {
    expect(computeFilterChipPlan([], CHIP_PLAN_WIDTH)).toStrictEqual({
      hiddenCount: 0,
      visibleCount: 0,
    });
    expect(computeFilterChipPlan(chipUnits, Number.NaN)).toStrictEqual({
      hiddenCount: 0,
      visibleCount: CHIP_VISIBLE_COUNT,
    });
    expect(computeFilterChipPlan(chipUnits, 0)).toStrictEqual({
      hiddenCount: 0,
      visibleCount: CHIP_VISIBLE_COUNT,
    });
    expect(
      computeFilterChipPlan(chipUnits, CHIP_PLAN_WIDE_WIDTH),
    ).toStrictEqual({
      hiddenCount: 0,
      visibleCount: CHIP_VISIBLE_COUNT,
    });
  },
  runChipPlanNarrowTest = function runChipPlanNarrowTest(): void {
    const narrow = computeFilterChipPlan(chipUnits, CHIP_PLAN_NARROW_WIDTH);

    expect(narrow.visibleCount).toBeLessThan(CHIP_VISIBLE_COUNT);
    expect(narrow.hiddenCount).toBeGreaterThan(0);
    expect(computeFilterChipPlan(chipUnits, CHIP_PLAN_MIN_WIDTH)).toStrictEqual(
      {
        hiddenCount: 2,
        visibleCount: 1,
      },
    );
  },
  runChipBudgetTest = function runChipBudgetTest(): void {
    expect(computeFilterChipBudget({ units: chipUnits })).toStrictEqual({
      availableWidth: undefined,
      ownLine: false,
    });
    expect(
      computeFilterChipBudget({
        actionsWidth: 100,
        railWidth: 100,
        units: chipUnits,
      }),
    ).toStrictEqual({ availableWidth: 80, ownLine: true });
    expect(
      computeFilterChipBudget({
        actionsWidth: 100,
        railWidth: 2000,
        units: chipUnits,
      }),
    ).toMatchObject({ ownLine: false });
    expect(
      computeFilterChipBudget({
        actionsWidth: 100,
        railWidth: 600,
        units: chipUnits,
      }),
    ).toStrictEqual({ availableWidth: 580, ownLine: true });
    expect(
      computeFilterChipBudget({
        actionsWidth: 0,
        railWidth: 2000,
        units: chipUnits,
      }),
    ).toStrictEqual({ availableWidth: undefined, ownLine: false });
  },
  runFindInactiveQueryTest = function runFindInactiveQueryTest(): void {
    expect(
      resolveFindMatches(
        {
          allRows: findRows,
          hasActiveFilters: false,
          rows: findRows,
          searchColumns: findSearchColumns,
        },
        false,
        "abc",
      ),
    ).toStrictEqual({
      canSearchAll: false,
      marksByNoteId: new Map(),
      matches: [],
      queryActive: false,
    });
  },
  runFindFilteredMatchesTest = function runFindFilteredMatchesTest(): void {
    const active = resolveFindMatches(
      {
        allRows: findRows,
        hasActiveFilters: true,
        rows: [findRows[1]],
        searchColumns: findSearchColumns,
      },
      true,
      "ABC",
    );

    expect(active.queryActive).toBe(true);
    expect(active.matches).toStrictEqual([]);
    expect(active.canSearchAll).toBe(true);
    expect(active.marksByNoteId.size).toBe(0);
  },
  runFindMatchesTest = function runFindMatchesTest(): void {
    const matches = resolveFindMatches(
      {
        allRows: findRows,
        hasActiveFilters: false,
        rows: findRows,
        searchColumns: findSearchColumns,
      },
      true,
      "abc",
    );

    expect(matches.matches.map((note) => note.id)).toStrictEqual([1]);
    expect(matches.marksByNoteId.get(1)?.serial).toStrictEqual([
      "ABC".toLowerCase(),
    ]);
    expect(resolveCurrentIndex([], 2)).toBe(-1);
    expect(resolveCurrentIndex(findRows, -1)).toBe(0);
    expect(resolveCurrentMatchId(findRows, -1)).toBeUndefined();
    expect(resolveCurrentMatchId(findRows, 1)).toBe(2);
  };

describe("table column models", () => {
  test("parse dates, denominations and grades", () => {
    expect.hasAssertions();

    runDateParsingTest();
    runDenominationParsingTest();
    runGradeParsingTest();
    runDenominationNormalizationTest();
  });

  test("search notes and expose column metadata", () => {
    expect.hasAssertions();

    runSearchMatchingTest();
    runColumnSearchTest();
    runColumnVisibilityTest();
    runColumnKeyListTest();
  });

  test("compute column widths and sticky offsets", () => {
    expect.hasAssertions();

    runColumnWidthTest();
    runStickyOffsetTest();
    runUnweightedWidthTest();
  });
});

describe("table filters", () => {
  test("parse, commit and group filter conditions", () => {
    expect.hasAssertions();

    runFilterMetadataTest();
    runConditionCombinationTest();
    runFilterInputTokenTest();
    runFilterInputRangeTest();
    runGroupConditionsTest();
  });

  test("plan filter chips and budgets", () => {
    expect.hasAssertions();

    runChipUnitsTest();
    runChipPlanFallbackTest();
    runChipPlanNarrowTest();
    runChipBudgetTest();
  });

  test("resolve find matches, marks and current match", () => {
    expect.hasAssertions();

    runFindInactiveQueryTest();
    runFindFilteredMatchesTest();
    runFindMatchesTest();
  });
});
