import { describe, expect, test } from "vitest";
import {
  moveNotesRun,
  rowRunAt,
  selectedRunFor,
  withDisplayOrder,
} from "./noteRuns";
import type { Note } from "../types/domain";

const note = function note(id: number, displayOrder: number | null = id): Note {
    return {
      id,
      collection_id: 1,
      display_order: displayOrder,
    } as Note;
  },
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  LAST_ROW_INDEX = 3,
  UNSET_DISPLAY_ORDER_NOTE_ID = 7,
  ORDERED_NOTE_ID = 9,
  EXISTING_DISPLAY_ORDER = 5,
  notes = [note(1), note(2), note(THIRD_NOTE_ID), note(FOURTH_NOTE_ID)],
  ids = (list: Note[]) => list.map((entry) => entry.id);

describe("rowRunAt", () => {
  test("bounds a single row by the list edges", () => {
    expect.hasAssertions();
    expect(rowRunAt(notes, 0)).toEqual({
      start: 0,
      end: 0,
      length: 1,
      canMoveUp: false,
      canMoveDown: true,
    });
    expect(rowRunAt(notes, LAST_ROW_INDEX).canMoveUp).toBe(true);
    expect(rowRunAt(notes, LAST_ROW_INDEX).canMoveDown).toBe(false);
  });
});

describe("selectedRunFor", () => {
  test("is null for an empty or gapped selection", () => {
    expect.hasAssertions();
    expect(selectedRunFor(notes, new Set())).toBeNull();
    expect(selectedRunFor(notes, new Set([1, THIRD_NOTE_ID]))).toBeNull();
  });

  test("is the whole selection when contiguous", () => {
    expect.hasAssertions();
    expect(selectedRunFor(notes, new Set([2, THIRD_NOTE_ID]))).toEqual({
      start: 1,
      end: 2,
      length: 2,
      canMoveUp: true,
      canMoveDown: true,
    });
  });
});

describe("moveNotesRun", () => {
  test("moves a row past its neighbour", () => {
    expect.hasAssertions();
    expect(ids(moveNotesRun(notes, rowRunAt(notes, 1), -1) ?? [])).toEqual([
      2,
      1,
      THIRD_NOTE_ID,
      FOURTH_NOTE_ID,
    ]);
    expect(ids(moveNotesRun(notes, rowRunAt(notes, 1), 1) ?? [])).toEqual([
      1,
      THIRD_NOTE_ID,
      2,
      FOURTH_NOTE_ID,
    ]);
  });

  test("moves a contiguous run as one block", () => {
    expect.hasAssertions();
    expect(
      ids(
        moveNotesRun(
          notes,
          selectedRunFor(notes, new Set([2, THIRD_NOTE_ID])),
          1,
        ) ?? [],
      ),
    ).toEqual([1, FOURTH_NOTE_ID, 2, THIRD_NOTE_ID]);
  });

  test("refuses a move past the edge", () => {
    expect.hasAssertions();
    expect(moveNotesRun(notes, rowRunAt(notes, 0), -1)).toBeNull();
    expect(moveNotesRun(notes, rowRunAt(notes, LAST_ROW_INDEX), 1)).toBeNull();
    expect(moveNotesRun(notes, null, 1)).toBeNull();
  });
});

describe("withDisplayOrder", () => {
  test("renumbers the rows from one", () => {
    expect.hasAssertions();
    expect(
      withDisplayOrder([
        note(UNSET_DISPLAY_ORDER_NOTE_ID, null),
        note(ORDERED_NOTE_ID, EXISTING_DISPLAY_ORDER),
      ]).map((note) => note.display_order),
    ).toEqual([1, 2]);
  });
});
