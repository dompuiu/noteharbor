import { type ComponentProps, type JSX, memo } from "react";
import noteRowPartsModule from "./note-row-parts";

// One note row. The memo boundary lives here: props are plain values plus one
// Stable `handlers` object, so moving the cursor, ticking a checkbox or
// Hovering a thumbnail re-renders only the rows whose props changed.
//
// The contract, and what must stay true of it:
//
// - `note`: the server object itself. Its identity is stable until a refetch,
//   So a parent commit cannot make a row render by rebuilding a copy of it.
// - `index`: the note's position in the filtered list. Zebra parity reads it,
//   And it only changes when the list does.
// - `isSelected`, `isActive`, `isDragging`, `isFindCurrent`, `dropPlacement`:
//   The row-level facts the table owns. `isFindCurrent` marks the note the
//   Transient find bar is on.
// - `findMarks`: the terms the find query matched in this row, or undefined. It is
//   Kept outside `model` so a find keystroke only reaches the rows whose marks
//   Changed; the row merges it with the filter marks before painting cells.
// - `model`: everything derived from the note and the table geometry — filter
//   Marks, each cell's class and pinned offset, the thumbnail, the tags plan.
//   It is bundled because all of it is rebuilt together when the note, the
//   Columns or the filter change, and a row must never recompute any of it.
// - `columns`, `showGutter`, `totalColumnCount`, `canReorder`: the table's
//   Structure at this commit. `canMove` hides the menu's Move to… when the
//   Workspace has one collection.
// - `reorderRail`: whether this view paints the reorder rail at all. It stays
//   True while an order save is in flight, so the rail never blanks mid-save;
//   `canReorder` is what gates the drop, not the paint.
// - `canMoveUp`, `canMoveDown`: the menu's Move up / Move down state. The menu
//   Moves this row alone; a selection is moved from the bulk bar.
// - `handlers`: one object with a stable identity; every member reads live
//   State through a ref instead of closing over it.
//
// Nothing here may become a fresh object, array or function per parent render:
// A new `columns` array or an inline handler re-renders every row, which is the
// Cost this boundary exists to avoid.

type NoteRowProperties = ComponentProps<
  typeof noteRowPartsModule.NoteRowLayout
>;

const { NoteRowLayout } = noteRowPartsModule,
  reportNoteRowRender = function reportNoteRowRender(noteId: number): void {
    if (!import.meta.env.DEV) {
      return;
    }
    // The dev readout counts the distinct rows that ran in the current commit.
    // Its set lives on a global that exists only while the readout is mounted,
    // So the optional call costs nothing when the readout is off and the whole
    // Branch is dropped from production builds.
    const performanceRows = (
      globalThis as typeof globalThis & {
        __noteHarborPerformanceRows?: Set<number>;
      }
    ).__noteHarborPerformanceRows;
    performanceRows?.add(noteId);
  },
  NoteRowRender = function NoteRowRender(
    properties: NoteRowProperties,
  ): JSX.Element {
    reportNoteRowRender(properties.note.id);
    return <NoteRowLayout {...properties} />;
  },
  NoteRow = memo(NoteRowRender);

export default NoteRow;
