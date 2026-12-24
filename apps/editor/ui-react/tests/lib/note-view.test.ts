import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import noteViewModule from "../../src/lib/note-view";
import tableColumnsModule from "../../src/lib/table-columns";
import tableFiltersModule from "../../src/lib/table-filters";

const { applyNoteView, sortNotesBySort } = noteViewModule,
  { dataColumns } = tableColumnsModule,
  { makeCondition } = tableFiltersModule,
  { makeNote } = fixturesModule,
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  FIFTH_NOTE_ID = 5,
  SIXTH_NOTE_ID = 6,
  SEVENTH_NOTE_ID = 7,
  NOTE_COUNT = 100,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "",
      collection_id: 1,
      collection_order: 1,
      denomination: `NOTE-${id}`,
      display_order: id,
      grade: "",
      grading_company: "",
      id,
      issue_date: "",
      serial: "",
      tags: [],
      ...overrides,
    });
  },
  expectNoteIds = function expectNoteIds(
    result: readonly DomainTypes.Note[],
    expected: readonly number[],
  ): void {
    expect(result.map((entry) => entry.id)).toStrictEqual(expected);
  },
  runCatalogPrefixes = function runCatalogPrefixes(): void {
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

    expectNoteIds(result, [1, 2, THIRD_NOTE_ID, FOURTH_NOTE_ID]);
  },
  runFiltersBeforeSort = function runFiltersBeforeSort(): void {
    const notes = [
        note(1, { denomination: "beta" }),
        note(2, { denomination: "alpha" }),
        note(THIRD_NOTE_ID, { denomination: "alphabet" }),
      ],
      result = applyNoteView(notes, {
        conditions: [makeCondition("denomination", "alpha")],
        searchColumns: dataColumns,
        sortDirection: "asc",
        sortKey: "denomination",
      });

    expect(result.map((entry) => entry.denomination)).toStrictEqual([
      "alpha",
      "alphabet",
    ]);
  },
  runCollectionOrder = function runCollectionOrder(): void {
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

    expectNoteIds(result, [THIRD_NOTE_ID, 2, 1]);
  },
  makeReadCountingNotes = function makeReadCountingNotes(
    onRead: () => void,
  ): DomainTypes.Note[] {
    return Array.from({ length: NOTE_COUNT }, (_, index) => {
      const entry = note(index + 1);

      Object.defineProperty(entry, "denomination", {
        configurable: true,
        enumerable: true,
        get() {
          onRead();
          return `NOTE-${NOTE_COUNT - index}`;
        },
      });

      return entry;
    });
  },
  runSortReads = function runSortReads(): void {
    let reads = 0;
    const notes = makeReadCountingNotes(() => {
      reads += 1;
    });

    sortNotesBySort(notes, { direction: "asc", key: "denomination" });

    // The text and the column's parsed value are read once per note. A
    // Comparator that reads them instead would run O(n log n) times.
    expect(reads).toBe(notes.length * 2);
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

    expect(result.map((entry) => entry.id)).toStrictEqual([2]);
  });
});

describe("applyNoteView part 2", () => {
  test("keeps letter-prefixed catalog numbers under the catalog filter", () => {
    expect.hasAssertions();

    runCatalogPrefixes();
  });
});

describe("applyNoteView part 3", () => {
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

    expect(result.map((entry) => entry.id)).toStrictEqual([1, 2]);
  });
});

describe("applyNoteView part 4", () => {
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

    expect(result.map((entry) => entry.id)).toStrictEqual([1, 2]);
  });
});

describe("applyNoteView part 5", () => {
  test("applies the filter chips before sorting", () => {
    expect.hasAssertions();

    runFiltersBeforeSort();
  });
});

describe("applyNoteView part 6", () => {
  test("uses the collection order when asked for the collection sort", () => {
    expect.hasAssertions();

    runCollectionOrder();
  });
});

describe("applyNoteView part 7", () => {
  test("falls back to the collection order when no sort is chosen", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { collection_order: 2 }),
        note(2, { collection_order: 1 }),
      ],
      result = applyNoteView(notes, {
        collectionSortKey: "collection",
        sortKey: undefined,
      });

    expect(result.map((entry) => entry.id)).toStrictEqual([2, 1]);
  });
});

describe("applyNoteView part 8", () => {
  test("sorts by a field when the collection sort is not selected", () => {
    expect.hasAssertions();

    const notes = [
        note(1, { collection_order: 2, denomination: "zeta" }),
        note(2, { collection_order: 1, denomination: "alpha" }),
      ],
      result = applyNoteView(notes, {
        collectionSortKey: "collection",
        sortDirection: "asc",
        sortKey: "denomination",
      });

    expect(result.map((entry) => entry.id)).toStrictEqual([2, 1]);
  });
});

describe("sortNotesBySort", () => {
  test("reads each note's sort text and value once", () => {
    expect.hasAssertions();

    runSortReads();
  });
});
