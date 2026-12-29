/* oxlint-disable eslint/max-lines-per-function, eslint/max-lines, vitest/max-expects, typescript/prefer-readonly-parameter-types -- Note view tests keep fixtures and assertions together. */
import { describe, expect, test } from "vitest";
import fixturesModule from "./support/fixtures";
import noteViewModule from "../src/lib/note-view";
import tableColumnsModule from "../src/lib/table-columns";

const {
    addTagCondition,
    applyNoteView,
    doesConditionMatch,
    filterNotesByConditions,
    marksForNote,
    noteOrderValue,
    parseConditionsParam,
    serializeConditions,
    sortNotesBySort,
  } = noteViewModule,
  { dataColumns, getTableColumn } = tableColumnsModule,
  { makeCondition, makeNote } = fixturesModule,
  TAG_NAMES = [
    { id: 1, name: "Silver" },
    { id: 2, name: "Rare" },
  ],
  SER_3_NOTE_ID = 3,
  SER_2_NOTE_ID = 4,
  UNORDERED_NOTE_ID = 5,
  UNORDERED_ROW_INDEX = 3,
  BLANK_QUERY_LENGTH = 3,
  BLANK_QUERY = " ".repeat(BLANK_QUERY_LENGTH),
  MISSING = undefined,
  requireColumn = function requireColumn(
    key: string,
  ): NonNullable<ReturnType<typeof getTableColumn>> {
    const column = getTableColumn(key);
    if (column === undefined) {
      throw new Error(`Missing table column: ${key}`);
    }
    return column;
  },
  makeUnknownFieldCondition = function makeUnknownFieldCondition(): ReturnType<
    typeof makeCondition
  > {
    const condition = makeCondition({ value: "x" });
    Reflect.set(condition, "field", "missing");
    return condition;
  },
  makeRows = function makeRows(): ReturnType<typeof makeNote>[] {
    return [
      makeNote({
        catalog_number: "Fr. 2300",
        collection_id: 2,
        collection_order: 2,
        denomination: "1 Leu",
        display_order: 2,
        grade: "65",
        id: SER_3_NOTE_ID,
        issue_date: "2024-03-05",
        serial: "SER-3",
        tags: [TAG_NAMES[1]],
      }),
      makeNote({
        catalog_number: "Fr. 500",
        collection_id: 1,
        collection_order: 1,
        denomination: "500 Lei",
        display_order: 1,
        grade: "50",
        id: 2,
        issue_date: "12/31/2023",
        serial: "SER-1",
        tags: [TAG_NAMES[0]],
      }),
      makeNote({
        catalog_number: "P-22a",
        collection_id: 1,
        collection_order: 1,
        denomination: "10 Lei",
        display_order: 3,
        grade: "",
        id: SER_2_NOTE_ID,
        issue_date: "2022",
        serial: "SER-2",
        tags: [TAG_NAMES[0], TAG_NAMES[1]],
      }),
      makeNote({
        catalog_number: "ZZ",
        collection_id: 3,
        denomination: "No number",
        display_order: undefined,
        grade: "circulated",
        id: UNORDERED_NOTE_ID,
        issue_date: "bad",
        serial: undefined,
        tags: [],
      }),
    ];
  },
  expectConditionResult = function expectConditionResult(
    note: ReturnType<typeof makeNote>,
    condition: ReturnType<typeof makeCondition>,
    isMatch: boolean,
  ): void {
    expect(doesConditionMatch(note, condition)).toBe(isMatch);
  },
  expectFilteredIds = function expectFilteredIds(
    rows: readonly ReturnType<typeof makeNote>[],
    conditions: readonly ReturnType<typeof makeCondition>[],
    expectedIds: readonly number[],
  ): void {
    const filtered = filterNotesByConditions(rows, conditions, {
      searchColumns: dataColumns,
    });

    expect(filtered.map((note) => note.id)).toStrictEqual(expectedIds);
  },
  runConditionParsingTest = function runConditionParsingTest(): void {
    const conditions = [
        makeCondition({ field: "serial", value: "A B" }),
        makeCondition({ field: "tags", negated: true, value: "Rare" }),
      ],
      serialized = serializeConditions(conditions),
      parsed = parseConditionsParam(serialized);

    expect(serialized).toBe("serial:A%20B;tags:!Rare");
    expect(parsed).toMatchObject([
      { field: "serial", negated: false, value: "A B" },
      { field: "tags", negated: true, value: "Rare" },
    ]);
    expect(parseConditionsParam(MISSING)).toStrictEqual([]);
    expect(
      parseConditionsParam("bad;serial:;tags:!;unknown:x;serial:%E0%A4%A"),
    ).toStrictEqual([]);
    expect(parseConditionsParam("serial:!neg")).toMatchObject([
      { field: "serial", negated: true, value: "neg" },
    ]);
    expect(serializeConditions(MISSING)).toBe("");
  },
  runTagConditionTest = function runTagConditionTest(): void {
    const existing = [makeCondition({ field: "tags", value: "Silver" })],
      added = addTagCondition(existing, "silver"),
      negated = [
        makeCondition({ field: "tags", negated: true, value: "Silver" }),
      ];

    expect(added).toHaveLength(1);
    expect(addTagCondition(existing, "rare")).toHaveLength(2);
    expect(
      addTagCondition(existing, "rare", { replace: true }).map(
        (condition) => condition.value,
      ),
    ).toStrictEqual(["rare"]);
    expect(addTagCondition(negated, "Silver")).toHaveLength(2);
  },
  runFieldConditionMatchTest = function runFieldConditionMatchTest(): void {
    const [first] = makeRows();

    expectConditionResult(
      first,
      makeCondition({ field: "all", value: "2300" }),
      true,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "all", value: "zz" }),
      false,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "tags", value: "rare" }),
      true,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "tags", value: "sil,rare" }),
      false,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "tags", value: "silver" }),
      false,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "tags", value: "gold" }),
      false,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "serial", value: "!ser-3" }),
      false,
    );
  },
  runNegatedConditionMatchTest = function runNegatedConditionMatchTest(): void {
    const [first] = makeRows();

    expectConditionResult(
      first,
      makeCondition({ field: "serial", value: "!nope" }),
      true,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "serial", value: " SER-3 " }),
      true,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "denomination", value: "1,000" }),
      false,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "serial", value: "  " }),
      true,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "catalog_number", value: "Fr." }),
      true,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "catalog_number", value: "fr" }),
      true,
    );
    expectConditionResult(
      first,
      makeCondition({ field: "catalog_number", value: "Fr.2" }),
      false,
    );
  },
  runCustomConditionMatchTest = function runCustomConditionMatchTest(): void {
    const [first] = makeRows(),
      familyCondition = makeCondition({
        field: "catalog_number",
        value: "Fr.2",
      }),
      startsCondition = makeCondition({ field: "serial", value: "ser" }),
      familyColumn = {
        ...requireColumn("catalog_number"),
        matchMode: "catalogFamily" as const,
      },
      startsColumn = {
        ...requireColumn("serial"),
        matchMode: "startsWith" as const,
      };

    expect(
      doesConditionMatch(first, familyCondition, {
        getColumn: () => familyColumn,
      }),
    ).toBe(false);
    expect(
      doesConditionMatch(first, startsCondition, {
        getColumn: () => startsColumn,
      }),
    ).toBe(true);
  },
  runUnknownConditionFieldTest = function runUnknownConditionFieldTest(): void {
    const [first] = makeRows(),
      unknown = makeUnknownFieldCondition();

    expect(doesConditionMatch(first, unknown)).toBe(true);
    expect(
      doesConditionMatch(first, makeCondition({ field: "all", value: "  " })),
    ).toBe(true);
  },
  runFilterEmptyTest = function runFilterEmptyTest(): void {
    const rows = makeRows(),
      byEmpty = filterNotesByConditions(rows, [], {
        searchColumns: dataColumns,
      }),
      byMissing = filterNotesByConditions(rows, MISSING, {
        searchColumns: dataColumns,
      }),
      byBlank = filterNotesByConditions(
        rows,
        [makeCondition({ field: "serial", value: BLANK_QUERY })],
        { searchColumns: dataColumns },
      );

    expect(byEmpty).toBe(rows);
    expect(byMissing).toBe(rows);
    expect(byBlank).toBe(rows);
  },
  runFilterIdCasesTest = function runFilterIdCasesTest(): void {
    const rows = makeRows();

    expectFilteredIds(
      rows,
      [
        makeCondition({ field: "serial", value: "ser-1" }),
        makeCondition({ field: "serial", value: "ser-3" }),
      ],
      [SER_3_NOTE_ID, 2],
    );
    expectFilteredIds(
      rows,
      [
        makeCondition({ field: "serial", value: "ser-1" }),
        makeCondition({ field: "tags", value: "silver" }),
      ],
      [2],
    );
    expectFilteredIds(
      rows,
      [makeCondition({ field: "tags", negated: true, value: "silver" })],
      [SER_3_NOTE_ID, UNORDERED_NOTE_ID],
    );
    expectFilteredIds(
      rows,
      [
        makeCondition({ field: "serial", value: "ser-3" }),
        makeCondition({ field: "serial", negated: true, value: "ser-3" }),
      ],
      [],
    );
  },
  runFilterMixedTest = function runFilterMixedTest(): void {
    const rows = makeRows(),
      onlyNegatedMatch = filterNotesByConditions(
        rows,
        [makeCondition({ field: "tags", negated: true, value: "gold" })],
        { searchColumns: dataColumns },
      ),
      search = filterNotesByConditions(
        rows,
        [makeCondition({ field: "all", value: "silver 500" })],
        {
          searchColumns: [requireColumn("denomination"), requireColumn("tags")],
        },
      ),
      byColumns = filterNotesByConditions(
        rows,
        [makeCondition({ field: "collection_name", value: "src" })],
        {
          columns: [{ ...requireColumn("serial"), key: "collection_name" }],
          searchColumns: dataColumns,
        },
      ),
      negatedCondition = filterNotesByConditions(
        rows,
        [makeCondition({ field: "serial", negated: true, value: "ser-1" })],
        { searchColumns: dataColumns },
      );

    expect(onlyNegatedMatch).toStrictEqual(rows);
    expect(search.map((note) => note.id)).toStrictEqual([2]);
    expect(byColumns).toStrictEqual([]);
    expect(negatedCondition.map((note) => note.id)).toStrictEqual([
      SER_3_NOTE_ID,
      SER_2_NOTE_ID,
      UNORDERED_NOTE_ID,
    ]);
  },
  runOrderAndCollectionSortTest =
    function runOrderAndCollectionSortTest(): void {
      const rows = makeRows(),
        collectionAsc = applyNoteView(rows, {
          collectionSortKey: "collection",
          sortDirection: "asc",
        }),
        collectionDesc = applyNoteView(rows, {
          collectionSortKey: "collection",
          sortDirection: "desc",
        });

      expect(noteOrderValue(rows[UNORDERED_ROW_INDEX])).toBe(
        Number.MAX_SAFE_INTEGER,
      );
      expect(noteOrderValue(makeNote({ display_order: Number.NaN }))).toBe(
        Number.MAX_SAFE_INTEGER,
      );
      expect(collectionAsc.map((note) => note.id)).toStrictEqual([
        2,
        SER_2_NOTE_ID,
        SER_3_NOTE_ID,
        UNORDERED_NOTE_ID,
      ]);
      expect(collectionDesc.map((note) => note.id)).toStrictEqual([
        UNORDERED_NOTE_ID,
        SER_3_NOTE_ID,
        2,
        SER_2_NOTE_ID,
      ]);
    },
  runDateAndGradeSortTest = function runDateAndGradeSortTest(): void {
    const rows = makeRows(),
      dateAsc = sortNotesBySort(rows, {
        direction: "asc",
        key: "issue_date",
      }),
      dateDesc = sortNotesBySort(rows, {
        direction: "desc",
        key: "issue_date",
      }),
      gradeAsc = sortNotesBySort(rows, { direction: "asc", key: "grade" });

    expect(dateAsc.at(-1)?.id).toBe(UNORDERED_NOTE_ID);
    expect(dateDesc.at(-1)?.id).toBe(UNORDERED_NOTE_ID);
    expect(gradeAsc.at(-1)?.id).toBe(UNORDERED_NOTE_ID);
  },
  runTextAndNumericSortTest = function runTextAndNumericSortTest(): void {
    const missingTextCompare = sortNotesBySort(
        [
          makeNote({ display_order: 1, id: 1, serial: "b" }),
          makeNote({ display_order: 2, id: 2, serial: "a" }),
        ],
        { direction: "asc", key: "serial" },
      ),
      missingTextDesc = sortNotesBySort(
        [
          makeNote({ display_order: 1, id: 1, serial: "b" }),
          makeNote({ display_order: 2, id: 2, serial: "a" }),
        ],
        { direction: "desc", key: "serial" },
      ),
      numericEqual = sortNotesBySort(
        [
          makeNote({ display_order: 1, grade: "65", id: 1 }),
          makeNote({ display_order: 2, grade: "65", id: 2 }),
        ],
        { direction: "asc", key: "grade" },
      ),
      missingNumeric = sortNotesBySort(
        [
          makeNote({ display_order: 1, grade: "", id: 1 }),
          makeNote({ display_order: 2, grade: "65", id: 2 }),
        ],
        { direction: "asc", key: "grade" },
      );

    expect(missingTextCompare.map((note) => note.id)).toStrictEqual([2, 1]);
    expect(missingTextDesc.map((note) => note.id)).toStrictEqual([1, 2]);
    expect(numericEqual).toHaveLength(2);
    expect(missingNumeric.map((note) => note.id)).toStrictEqual([2, 1]);
  },
  runFallbackAndCustomSortTest = function runFallbackAndCustomSortTest(): void {
    const rows = makeRows(),
      defaultOrder = sortNotesBySort(rows, {
        direction: "desc",
        key: "not-a-column",
      }),
      collectionDefault = sortNotesBySort(rows, {
        direction: "asc",
        key: "not-a-column",
      }),
      customColumns = [
        { ...requireColumn("serial"), key: "custom", sortable: true },
      ],
      customSorted = sortNotesBySort(rows, {
        columns: customColumns,
        direction: "asc",
        key: "custom",
      }),
      invalidColumn = requireColumn("actions"),
      [first] = rows;

    expect(defaultOrder.map((note) => note.id)).toStrictEqual([
      UNORDERED_NOTE_ID,
      SER_2_NOTE_ID,
      SER_3_NOTE_ID,
      2,
    ]);
    expect(collectionDefault.map((note) => note.id)).toStrictEqual([
      2,
      SER_3_NOTE_ID,
      SER_2_NOTE_ID,
      UNORDERED_NOTE_ID,
    ]);
    expect(customSorted.map((note) => note.id)).toContain(2);
    expect(
      doesConditionMatch(first, makeUnknownFieldCondition(), {
        getColumn: () => invalidColumn,
      }),
    ).toBe(false);
  },
  runApplyViewTest = function runApplyViewTest(): void {
    const rows = makeRows(),
      scoped = applyNoteView(rows, { collectionId: 1 }),
      filtered = applyNoteView(rows, {
        collectionId: 1,
        conditions: [makeCondition({ field: "tags", value: "rare" })],
        sortDirection: "desc",
        sortKey: "serial",
      }),
      collectionKeyIgnored = applyNoteView(rows, {
        collectionSortKey: "collection",
        sortDirection: "asc",
        sortKey: "serial",
      }),
      explicitColumns = applyNoteView(rows, {
        columns: [requireColumn("serial")],
        conditions: [makeCondition({ field: "serial", value: "ser-2" })],
        searchColumns: [requireColumn("serial")],
      });

    expect(scoped.map((note) => note.id)).toStrictEqual([2, SER_2_NOTE_ID]);
    expect(filtered.map((note) => note.id)).toStrictEqual([SER_2_NOTE_ID]);
    expect(collectionKeyIgnored.map((note) => note.id)).toStrictEqual([
      UNORDERED_NOTE_ID,
      2,
      SER_2_NOTE_ID,
      SER_3_NOTE_ID,
    ]);
    expect(explicitColumns.map((note) => note.id)).toStrictEqual([
      SER_2_NOTE_ID,
    ]);
  },
  runMarksTest = function runMarksTest(): void {
    const rows = makeRows(),
      [first] = rows,
      marks = marksForNote(
        first,
        [
          makeCondition({ field: "serial", value: "ser-3" }),
          makeCondition({ field: "all", value: "fr. ser-3" }),
          makeCondition({ field: "serial", negated: true, value: "ser-3" }),
          makeCondition({ field: "serial", value: "nope" }),
        ],
        { searchColumns: dataColumns },
      ),
      emptyMarks = marksForNote(first, MISSING, {
        searchColumns: dataColumns,
      }),
      duplicateMarks = marksForNote(
        first,
        [
          makeCondition({ field: "serial", value: "SER-3" }),
          makeCondition({ field: "serial", value: "SER-3" }),
        ],
        { searchColumns: dataColumns },
      );

    expect(marks.serial).toContain("ser-3");
    expect(marks.catalog_number).toContain("fr.");
    expect(emptyMarks).toStrictEqual({});
    expect(duplicateMarks.serial).toStrictEqual(["SER-3"]);
    expect(
      marksForNote(
        makeNote({ denomination: "1000 Lei" }),
        [makeCondition({ field: "all", value: "1000" })],
        { normalized: true, searchColumns: dataColumns },
      ).denomination,
    ).toContain("1,000");
  };

describe("note view conditions and filtering", () => {
  test("parses and serializes conditions", () => {
    expect.hasAssertions();

    runConditionParsingTest();
  });

  test("adds and replaces tag conditions", () => {
    expect.hasAssertions();

    runTagConditionTest();
  });

  test("matches field and tag conditions", () => {
    expect.hasAssertions();

    runFieldConditionMatchTest();
  });

  test("matches negated and whitespace conditions", () => {
    expect.hasAssertions();

    runNegatedConditionMatchTest();
  });

  test("uses custom column match modes", () => {
    expect.hasAssertions();

    runCustomConditionMatchTest();
  });

  test("matches unknown columns and blank all fields", () => {
    expect.hasAssertions();

    runUnknownConditionFieldTest();
  });

  test("returns rows for empty, missing and blank filters", () => {
    expect.hasAssertions();

    runFilterEmptyTest();
  });

  test("filters notes by condition groups", () => {
    expect.hasAssertions();

    runFilterIdCasesTest();
  });

  test("filters notes by negated, search and custom columns", () => {
    expect.hasAssertions();

    runFilterMixedTest();
  });
});

describe("note view sorting and application", () => {
  test("sorts notes by order value and collection", () => {
    expect.hasAssertions();

    runOrderAndCollectionSortTest();
  });

  test("sorts notes by date and grade", () => {
    expect.hasAssertions();

    runDateAndGradeSortTest();
  });

  test("sorts notes by text and numeric columns", () => {
    expect.hasAssertions();

    runTextAndNumericSortTest();
  });

  test("sorts notes with fallback and custom columns", () => {
    expect.hasAssertions();

    runFallbackAndCustomSortTest();
  });

  test("applies views and scopes notes", () => {
    expect.hasAssertions();

    runApplyViewTest();
  });

  test("computes filter marks", () => {
    expect.hasAssertions();

    runMarksTest();
  });
});
