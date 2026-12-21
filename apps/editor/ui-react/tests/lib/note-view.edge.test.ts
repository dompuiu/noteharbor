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
  tagsField = tagsColumnKey as DomainTypes.FilterField;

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

  test("empty filters match, tag filters without values match, and unknown fields pass", () => {
    expect.hasAssertions();

    const notes = [
        makeNote({ id: 1, tags: [makeTag({ name: "silver" })] }),
        makeNote({ id: 2, tags: [] }),
      ],
      // eslint-disable-next-line eslint/no-magic-numbers -- Fixed-width blank input.
      paddedDenomination = makeCondition("denomination", " ".repeat(3));

    expect(
      filterNotesByConditions(notes, [paddedDenomination], {
        searchColumns: dataColumns,
      }),
    ).toHaveLength(2);
    expect(
      filterNotesByConditions(notes, [makeCondition(tagsField, " , ")], {
        searchColumns: dataColumns,
      }),
    ).toHaveLength(2);
    expect(
      filterNotesByConditions(
        notes,
        [
          {
            field: "bogus" as DomainTypes.FilterField,
            id: "x",
            negated: false,
            value: "x",
          },
        ],
        { searchColumns: dataColumns },
      ),
    ).toHaveLength(2);
  });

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

  test("does not add a duplicate tag chip", () => {
    expect.hasAssertions();

    const current = [makeCondition(tagsField, "Silver")],
      next = addTagCondition(current, "silver");

    expect(next).toHaveLength(1);
    expect(next[0].value).toBe("Silver");
  });
});
