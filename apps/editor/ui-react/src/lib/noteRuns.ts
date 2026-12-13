import type { Note } from "../types/domain";

// One run of adjacent rows: the unit a reorder moves. A single row and the
// whole selection both resolve to this shape, so the bar and the keyboard
// shortcuts speak the same unit.

export interface NoteRun {
  start: number;
  end: number;
  length: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
}

// A single row's run: one step up or down, bounded by the table's edges.
export function rowRunAt(notes: Note[], index: number): NoteRun {
  return {
    start: index,
    end: index,
    length: 1,
    canMoveUp: index > 0,
    canMoveDown: index < notes.length - 1,
  };
}

// The whole selection as one run, but only when it is contiguous. A gapped
// selection has no unambiguous bulk move, so it is refused rather than
// partially moving. This is the one unit the bulk bar and the shortcut share.
export function selectedRunFor(
  notes: Note[],
  selectedIdSet: Set<number>,
): NoteRun | null {
  let first = -1;
  let last = -1;
  let count = 0;

  notes.forEach((note, index) => {
    if (!selectedIdSet.has(note.id)) {
      return;
    }

    if (first < 0) {
      first = index;
    }

    last = index;
    count += 1;
  });

  if (count === 0 || last - first + 1 !== count) {
    return null;
  }

  return {
    start: first,
    end: last,
    length: count,
    canMoveUp: first > 0,
    canMoveDown: last < notes.length - 1,
  };
}

// One step of a run: past its predecessor for up, past its successor for down.
// A run at the boundary has nowhere to go and returns null, which the callers
// read as a no-op (no save, no request).
export function moveNotesRun(
  notes: Note[],
  run: NoteRun | null,
  direction: number,
): Note[] | null {
  if (!run) {
    return null;
  }

  if (direction < 0) {
    if (!run.canMoveUp) {
      return null;
    }

    return [
      ...notes.slice(0, run.start - 1),
      ...notes.slice(run.start, run.end + 1),
      notes[run.start - 1],
      ...notes.slice(run.end + 1),
    ];
  }

  if (!run.canMoveDown) {
    return null;
  }

  return [
    ...notes.slice(0, run.start),
    notes[run.end + 1],
    ...notes.slice(run.start, run.end + 1),
    ...notes.slice(run.end + 2),
  ];
}

// The display order follows the painted row order, and the backend closes the
// gap the same way after a delete or a move.
export function withDisplayOrder(notes: Note[]): Note[] {
  return notes.map((note, index) => ({
    ...note,
    display_order: index + 1,
  }));
}
