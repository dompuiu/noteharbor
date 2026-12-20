import { describe, expect, test } from "vitest";
import type { Note } from "../types/domain";
import { applyNoteView, sortNotesBySort } from "./noteView";
import { dataColumns } from "./tableColumns";
import { makeCondition } from "./tableFilters";
import { makeNote } from "../test/fixtures";

const THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  FIFTH_NOTE_ID = 5,
  SIXTH_NOTE_ID = 6,
  SEVENTH_NOTE_ID = 7,
  NOTE_COUNT = 100,
  note = function note(id: number, overrides: Partial<Note> = {}): Note {
    return makeNote({
      id,
      collection_id: 1,
      collection_order: 1,
      display_order: id,
      denomination: `NOTE-${id}`,
      catalog_number: "",
      issue_date: "",
      grading_company: "",
      grade: "",
      serial: "",
      tags: [],
      ...overrides,
    });
  };

describe("applyNoteView", () => {
  test("scopes to one collection before filtering", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { collection_id: 1, denomination: "alpha" }),
        note(2, { collection_id: 2, denomination: "alpha" }),
        note(THIRD_NOTE_ID, { collection_id: 2, denomination: "beta" }),
      ],
      result = applyNoteView(notes, {
        collectionId: 2,
        conditions: [makeCondition("denomination", "alpha")],
        searchColumns: dataColumns,
      });

    expect(result.map((entry) => entry.id)).toEqual([2]);
  });

  test("keeps letter-prefixed catalog numbers under the catalog filter", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { catalog_number: "M1" }),
        note(2, { catalog_number: "M2" }),
        note(THIRD_NOTE_ID, { catalog_number: "M10" }),
        note(FOURTH_NOTE_ID, { catalog_number: "MA" }),
        note(FIFTH_NOTE_ID, { catalog_number: "N1" }),
        note(SIXTH_NOTE_ID, { catalog_number: "22" }),
        note(SEVENTH_NOTE_ID, { catalog_number: "220" }),
      ],
      result = applyNoteView(notes, {
        conditions: [makeCondition("catalog_number", "m")],
        searchColumns: dataColumns,
      });

    expect(result.map((entry) => entry.id)).toEqual([
      1,
      2,
      THIRD_NOTE_ID,
      FOURTH_NOTE_ID,
    ]);
  });

  test("still excludes a longer number under a numeric catalog filter", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { catalog_number: "22" }),
        note(2, { catalog_number: "22a" }),
        note(THIRD_NOTE_ID, { catalog_number: "220" }),
      ],
      result = applyNoteView(notes, {
        conditions: [makeCondition("catalog_number", "22")],
        searchColumns: dataColumns,
      });

    expect(result.map((entry) => entry.id)).toEqual([1, 2]);
  });

  test("keeps separator notation under the catalog filter", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { catalog_number: "22" }),
        note(2, { catalog_number: "22-3" }),
        note(THIRD_NOTE_ID, { catalog_number: "220" }),
      ],
      result = applyNoteView(notes, {
        conditions: [makeCondition("catalog_number", "22")],
        searchColumns: dataColumns,
      });

    expect(result.map((entry) => entry.id)).toEqual([1, 2]);
  });

  test("applies the filter chips before sorting", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { denomination: "beta" }),
        note(2, { denomination: "alpha" }),
        note(THIRD_NOTE_ID, { denomination: "alphabet" }),
      ],
      result = applyNoteView(notes, {
        conditions: [makeCondition("denomination", "alpha")],
        searchColumns: dataColumns,
        sortKey: "denomination",
        sortDirection: "asc",
      });

    expect(result.map((entry) => entry.denomination)).toEqual([
      "alpha",
      "alphabet",
    ]);
  });

  test("uses the collection order when asked for the collection sort", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { collection_id: 2, collection_order: 2, display_order: 1 }),
        note(2, { collection_id: 1, collection_order: 1, display_order: 2 }),
        note(THIRD_NOTE_ID, {
          collection_id: 1,
          collection_order: 1,
          display_order: 1,
        }),
      ],
      result = applyNoteView(notes, {
        collectionSortKey: "collection",
        sortKey: "collection",
      });

    expect(result.map((entry) => entry.id)).toEqual([THIRD_NOTE_ID, 2, 1]);
  });

  test("falls back to the collection order when no sort is chosen", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { collection_order: 2 }),
        note(2, { collection_order: 1 }),
      ],
      result = applyNoteView(notes, {
        collectionSortKey: "collection",
        sortKey: null as unknown as string,
      });

    expect(result.map((entry) => entry.id)).toEqual([2, 1]);
  });

  test("sorts by a field when the collection sort is not selected", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { collection_order: 2, denomination: "zeta" }),
        note(2, { collection_order: 1, denomination: "alpha" }),
      ],
      result = applyNoteView(notes, {
        collectionSortKey: "collection",
        sortKey: "denomination",
        sortDirection: "asc",
      });

    expect(result.map((entry) => entry.id)).toEqual([2, 1]);
  });
});

describe("sortNotesBySort", () => {
  test("reads each note's sort text and value once", () => {
    expect.hasAssertions();

    let reads = 0;
    const notes = Array.from({ length: NOTE_COUNT }, (_, index) => {
      const entry = note(index + 1);

      Object.defineProperty(entry, "denomination", {
        configurable: true,
        enumerable: true,
        get() {
          reads += 1;
          return `NOTE-${NOTE_COUNT - index}`;
        },
      });

      return entry;
    });

    sortNotesBySort(notes, "denomination", "asc");

    // The text and the column's parsed value are read once per note. A
    // Comparator that reads them instead would run O(n log n) times.
    expect(reads).toBe(notes.length * 2);
  });
});
