import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import noteViewModule from "../../src/lib/note-view";
import tableColumnsModule from "../../src/lib/table-columns";
import tableFiltersModule from "../../src/lib/table-filters";

const {
    addTagCondition,
    filterNotesByConditions,
    parseConditionsParam,
    sortNotesBySort,
  } = noteViewModule,
  { dataColumns, tagsColumnKey } = tableColumnsModule,
  { makeNote, makeTag } = fixturesModule,
  { makeCondition } = tableFiltersModule,
  tagsField: DomainTypes.FilterField = "tags",
  BLANK_FILTER_WIDTH = 3,
  expectMatchesAll = function expectMatchesAll(
    notes: readonly DomainTypes.Note[],
    conditions: readonly DomainTypes.FilterCondition[],
  ): void {
    expect(
      filterNotesByConditions(notes, conditions, {
        searchColumns: dataColumns,
      }),
    ).toHaveLength(2);
  },
  runEmptyFilters = function runEmptyFilters(): void {
    const notes = [
        makeNote({ id: 1, tags: [makeTag({ name: "silver" })] }),
        makeNote({ id: 2, tags: [] }),
      ],
      paddedDenomination = makeCondition(
        "denomination",
        " ".repeat(BLANK_FILTER_WIDTH),
      ),
      bogusCondition = makeCondition(tagsField, "x");
    Reflect.set(bogusCondition, "field", "bogus");

    expectMatchesAll(notes, [paddedDenomination]);
    expectMatchesAll(notes, [makeCondition(tagsField, " , ")]);
    expectMatchesAll(notes, [bogusCondition]);
  };

describe("noteView edge cases", () => {
  test("reads tag names as sortable text", () => {
    expect.hasAssertions();

    const notes = [
      makeNote({ id: 1, tags: [makeTag({ name: "zeta" })] }),
      makeNote({ id: 2, tags: [makeTag({ name: "alpha" })] }),
    ];

    expect(
      sortNotesBySort(notes, {
        direction: "asc",
        key: tagsColumnKey,
      }).map((note) => note.id),
    ).toStrictEqual([2, 1]);
  });
});

describe("noteView edge cases part 2", () => {
  test("parses negated conditions and skips malformed encodings", () => {
    expect.hasAssertions();

    const parsed = parseConditionsParam(
      "denomination:!%E0%A4%A;catalog_number:!20;invalid;serial:%ZZ",
    );

    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      field: "catalog_number",
      negated: true,
      value: "20",
    });
    expect(parseConditionsParam("denomination:20")).toHaveLength(1);
  });
});

describe("noteView edge cases part 3", () => {
  test("empty filters match, tag filters without values match, and unknown fields pass", () => {
    expect.hasAssertions();

    runEmptyFilters();
  });
});

describe("noteView edge cases part 4", () => {
  test("negated filters exclude matches", () => {
    expect.hasAssertions();

    const notes = [
        makeNote({ denomination: "20 lei", id: 1 }),
        makeNote({ denomination: "5 lei", id: 2 }),
      ],
      conditions: DomainTypes.FilterCondition[] = [
        makeCondition("denomination", "!20"),
      ];

    expect(
      filterNotesByConditions(notes, conditions, {
        searchColumns: dataColumns,
      }).map((note) => note.id),
    ).toStrictEqual([2]);
  });
});

describe("noteView edge cases part 5", () => {
  test("does not add a duplicate tag chip", () => {
    expect.hasAssertions();

    const current = [makeCondition(tagsField, "Silver")],
      next = addTagCondition(current, "silver");

    expect(next).toHaveLength(1);
    expect(next[0].value).toBe("Silver");
  });
});
