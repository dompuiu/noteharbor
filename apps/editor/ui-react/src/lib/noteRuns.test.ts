import { describe, expect, test } from "vitest";
import {
  moveNotesRun,
  rowRunAt,
  selectedRunFor,
  withDisplayOrder,
} from "./noteRuns";
import type { Note } from "../types/domain";

function note(id: number, displayOrder: number | null = id): Note {
  return {
    id,
    collection_id: 1,
    display_order: displayOrder,
  } as Note;
}

const notes = [note(1), note(2), note(3), note(4)];
const ids = (list: Note[]) => list.map((entry) => entry.id);

describe("rowRunAt", () => {
  test("bounds a single row by the list edges", () => {
    expect(rowRunAt(notes, 0)).toEqual({
      start: 0,
      end: 0,
      length: 1,
      canMoveUp: false,
      canMoveDown: true,
    });
    expect(rowRunAt(notes, 3).canMoveUp).toBe(true);
    expect(rowRunAt(notes, 3).canMoveDown).toBe(false);
  });
});

describe("selectedRunFor", () => {
  test("is null for an empty or gapped selection", () => {
    expect(selectedRunFor(notes, new Set())).toBeNull();
    expect(selectedRunFor(notes, new Set([1, 3]))).toBeNull();
  });

  test("is the whole selection when contiguous", () => {
    expect(selectedRunFor(notes, new Set([2, 3]))).toEqual({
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
    expect(ids(moveNotesRun(notes, rowRunAt(notes, 1), -1) ?? [])).toEqual([
      2, 1, 3, 4,
    ]);
    expect(ids(moveNotesRun(notes, rowRunAt(notes, 1), 1) ?? [])).toEqual([
      1, 3, 2, 4,
    ]);
  });

  test("moves a contiguous run as one block", () => {
    expect(
      ids(moveNotesRun(notes, selectedRunFor(notes, new Set([2, 3])), 1) ?? []),
    ).toEqual([1, 4, 2, 3]);
  });

  test("refuses a move past the edge", () => {
    expect(moveNotesRun(notes, rowRunAt(notes, 0), -1)).toBeNull();
    expect(moveNotesRun(notes, rowRunAt(notes, 3), 1)).toBeNull();
    expect(moveNotesRun(notes, null, 1)).toBeNull();
  });
});

describe("withDisplayOrder", () => {
  test("renumbers the rows from one", () => {
    expect(
      withDisplayOrder([note(7, null), note(9, 5)]).map(
        (note) => note.display_order,
      ),
    ).toEqual([1, 2]);
  });
});
