import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import noteRunsModule from "../../src/lib/note-runs";

const { moveNotesRun, rowRunAt, selectedRunFor, withDisplayOrder } =
    noteRunsModule,
  { makeNote } = fixturesModule,
  note = function note(
    id: number,
    displayOrder: number | undefined = id,
  ): DomainTypes.Note {
    return makeNote({ display_order: displayOrder, id });
  },
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  LAST_ROW_INDEX = 3,
  UNSET_DISPLAY_ORDER_NOTE_ID = 7,
  ORDERED_NOTE_ID = 9,
  EXISTING_DISPLAY_ORDER = 5,
  notes = [note(1), note(2), note(THIRD_NOTE_ID), note(FOURTH_NOTE_ID)],
  ids = (list: readonly DomainTypes.Note[]): number[] =>
    list.map((entry) => entry.id),
  requireRun = function requireRun(
    run: readonly DomainTypes.Note[] | undefined,
  ): readonly DomainTypes.Note[] {
    if (!run) {
      throw new Error("Expected a moved run");
    }
    return run;
  },
  runMovePastNeighbour = function runMovePastNeighbour(): void {
    const movedUp = moveNotesRun(notes, rowRunAt(notes, 1), -1),
      movedDown = moveNotesRun(notes, rowRunAt(notes, 1), 1);

    expect(ids(requireRun(movedUp))).toStrictEqual([
      2,
      1,
      THIRD_NOTE_ID,
      FOURTH_NOTE_ID,
    ]);
    expect(ids(requireRun(movedDown))).toStrictEqual([
      1,
      THIRD_NOTE_ID,
      2,
      FOURTH_NOTE_ID,
    ]);
  };

describe("rowRunAt", () => {
  test("bounds a single row by the list edges", () => {
    expect.hasAssertions();
    expect(rowRunAt(notes, 0)).toStrictEqual({
      canMoveDown: true,
      canMoveUp: false,
      end: 0,
      length: 1,
      start: 0,
    });
    expect(rowRunAt(notes, LAST_ROW_INDEX).canMoveUp).toBe(true);
    expect(rowRunAt(notes, LAST_ROW_INDEX).canMoveDown).toBe(false);
  });
});

describe("selectedRunFor", () => {
  test("is undefined for an empty or gapped selection", () => {
    expect.hasAssertions();
    expect(selectedRunFor(notes, new Set())).toBeUndefined();
    expect(selectedRunFor(notes, new Set([1, THIRD_NOTE_ID]))).toBeUndefined();
  });

  test("is the whole selection when contiguous", () => {
    expect.hasAssertions();
    expect(selectedRunFor(notes, new Set([2, THIRD_NOTE_ID]))).toStrictEqual({
      canMoveDown: true,
      canMoveUp: true,
      end: 2,
      length: 2,
      start: 1,
    });
  });
});

describe("moveNotesRun", () => {
  test("moves a row past its neighbour", () => {
    expect.hasAssertions();

    runMovePastNeighbour();
  });
});

describe("moveNotesRun part 2", () => {
  test("moves a contiguous run as one block", () => {
    expect.hasAssertions();

    const moved = moveNotesRun(
      notes,
      selectedRunFor(notes, new Set([2, THIRD_NOTE_ID])),
      1,
    );

    expect(ids(requireRun(moved))).toStrictEqual([
      1,
      FOURTH_NOTE_ID,
      2,
      THIRD_NOTE_ID,
    ]);
  });
});

describe("moveNotesRun part 3", () => {
  test("refuses a move past the edge", () => {
    expect.hasAssertions();
    expect(moveNotesRun(notes, rowRunAt(notes, 0), -1)).toBeUndefined();
    expect(
      moveNotesRun(notes, rowRunAt(notes, LAST_ROW_INDEX), 1),
    ).toBeUndefined();
    expect(moveNotesRun(notes, undefined, 1)).toBeUndefined();
  });
});

describe("withDisplayOrder", () => {
  test("renumbers the rows from one", () => {
    expect.hasAssertions();
    expect(
      withDisplayOrder([
        note(UNSET_DISPLAY_ORDER_NOTE_ID),
        note(ORDERED_NOTE_ID, EXISTING_DISPLAY_ORDER),
      ]).map((note) => note.display_order),
    ).toStrictEqual([1, 2]);
  });
});
