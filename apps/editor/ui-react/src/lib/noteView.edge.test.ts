import { describe, expect, test } from "vitest";
import { makeNote, makeTag } from "../test/fixtures";
import {
  addTagCondition,
  filterNotesByConditions,
  parseConditionsParam,
  sortNotesBySort,
} from "./noteView";
import { dataColumns, tagsColumnKey } from "./tableColumns";
import { makeCondition } from "./tableFilters";
import type { FilterCondition, FilterField } from "../types/domain";

const tagsField = tagsColumnKey as FilterField;

describe("noteView edge cases", () => {
  test("reads tag names as sortable text", () => {
    expect.hasAssertions();

    const notes = [
      makeNote({ id: 1, tags: [makeTag({ name: "zeta" })] }),
      makeNote({ id: 2, tags: [makeTag({ name: "alpha" })] }),
    ];

    expect(
      sortNotesBySort(notes, tagsColumnKey, "asc").map((note) => note.id),
    ).toEqual([2, 1]);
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
    ];

    expect(
      filterNotesByConditions(
        notes,
        [makeCondition("denomination", "   ")],
        dataColumns,
      ),
    ).toHaveLength(2);
    expect(
      filterNotesByConditions(
        notes,
        [makeCondition(tagsField, " , ")],
        dataColumns,
      ),
    ).toHaveLength(2);
    expect(
      filterNotesByConditions(
        notes,
        [
          {
            field: "bogus" as FilterField,
            id: "x",
            negated: false,
            value: "x",
          },
        ],
        dataColumns,
      ),
    ).toHaveLength(2);
  });

  test("negated filters exclude matches", () => {
    expect.hasAssertions();

    const notes = [
        makeNote({ denomination: "20 lei", id: 1 }),
        makeNote({ denomination: "5 lei", id: 2 }),
      ],
      conditions: FilterCondition[] = [makeCondition("denomination", "!20")];

    expect(
      filterNotesByConditions(notes, conditions, dataColumns).map(
        (note) => note.id,
      ),
    ).toEqual([2]);
  });

  test("does not add a duplicate tag chip", () => {
    expect.hasAssertions();

    const current = [makeCondition(tagsField, "Silver")],
      next = addTagCondition(current, "silver");

    expect(next).toHaveLength(1);
    expect(next[0].value).toBe("Silver");
  });
});
