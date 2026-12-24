import type DomainTypes from "../types/domain";

// One run of adjacent rows: the unit a reorder moves. A single row and the
// Whole selection both resolve to this shape, so the bar and the keyboard
// Shortcuts speak the same unit.

interface NoteRun {
  readonly start: number;
  readonly end: number;
  readonly length: number;
  readonly canMoveUp: boolean;
  readonly canMoveDown: boolean;
}

// A single row's run: one step up or down, bounded by the table's edges.
const rowRunAt = function rowRunAt(
    notes: readonly DomainTypes.Note[],
    index: number,
  ): NoteRun {
    return {
      canMoveDown: index < notes.length - 1,
      canMoveUp: index > 0,
      end: index,
      length: 1,
      start: index,
    };
  },
  // The whole selection as one run, but only when it is contiguous. A gapped
  // Selection has no unambiguous bulk move, so it is refused rather than
  // Partially moving. This is the one unit the bulk bar and the shortcut share.
  selectedRunBounds = function selectedRunBounds(
    notes: readonly DomainTypes.Note[],
    selectedIdSet: Readonly<Set<number>>,
  ): { count: number; first: number; last: number } {
    const selectedIndexes = notes
      .keys()
      .filter((index) => selectedIdSet.has(notes[index].id))
      .toArray();

    return {
      count: selectedIndexes.length,
      first: selectedIndexes[0] ?? -1,
      last: selectedIndexes.at(-1) ?? -1,
    };
  },
  selectedRunFor = function selectedRunFor(
    notes: readonly DomainTypes.Note[],
    selectedIdSet: Readonly<Set<number>>,
  ): NoteRun | undefined {
    const { count, first, last } = selectedRunBounds(notes, selectedIdSet);

    if (count === 0 || last - first + 1 !== count) {
      return undefined;
    }

    return {
      canMoveDown: last < notes.length - 1,
      canMoveUp: first > 0,
      end: last,
      length: count,
      start: first,
    };
  },
  moveNotesRunUp = function moveNotesRunUp(
    notes: readonly DomainTypes.Note[],
    run: NoteRun,
  ): readonly DomainTypes.Note[] | undefined {
    if (!run.canMoveUp) {
      return undefined;
    }

    return [
      ...notes.slice(0, run.start - 1),
      ...notes.slice(run.start, run.end + 1),
      notes[run.start - 1],
      ...notes.slice(run.end + 1),
    ];
  },
  moveNotesRunDown = function moveNotesRunDown(
    notes: readonly DomainTypes.Note[],
    run: NoteRun,
  ): readonly DomainTypes.Note[] | undefined {
    if (!run.canMoveDown) {
      return undefined;
    }

    return [
      ...notes.slice(0, run.start),
      notes[run.end + 1],
      ...notes.slice(run.start, run.end + 1),
      ...notes.slice(run.end + 2),
    ];
  },
  // One step of a run: past its predecessor for up, past its successor for down.
  // A run at the boundary has nowhere to go and returns undefined, which the callers
  // Read as a no-op (no save, no request).
  moveNotesRun = function moveNotesRun(
    notes: readonly DomainTypes.Note[],
    run: NoteRun | undefined,
    direction: number,
  ): readonly DomainTypes.Note[] | undefined {
    if (!run) {
      return undefined;
    }

    if (direction < 0) {
      return moveNotesRunUp(notes, run);
    }

    return moveNotesRunDown(notes, run);
  },
  // The display order follows the painted row order, and the backend closes the
  // Gap the same way after a delete or a move.
  withDisplayOrder = function withDisplayOrder(
    notes: readonly DomainTypes.Note[],
  ): readonly DomainTypes.Note[] {
    return notes.map((note, index) => {
      const returnValue = {
        ...note,
        display_order: index + 1,
      };
      return returnValue;
    });
  },
  noteRunsModule = {
    moveNotesRun,
    rowRunAt,
    selectedRunFor,
    withDisplayOrder,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { NoteRun };

export default noteRunsModule;
