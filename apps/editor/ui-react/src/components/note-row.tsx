import { type JSX, memo } from "react";
import type DomainTypes from "../types/domain";
import NoteRowCell from "./note-row-cells";
import type TableViewTypes from "../types/table-view";
import noteRowHelpersModule from "./note-row-helpers";
import noteRowModelModule from "../lib/note-row-model";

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
interface NoteRowProperties {
  readonly canMove: boolean;
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dropPlacement: TableViewTypes.DropPlacement | undefined;
  readonly findMarks: Readonly<Record<string, readonly string[]>> | undefined;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly index: number;
  readonly isActive: boolean;
  readonly isDragging: boolean;
  readonly isFindCurrent: boolean;
  readonly isSelected: boolean;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly reorderRail: boolean;
  readonly showGutter: boolean;
  readonly totalColumnCount: number;
}

const { noteRowLabel } = noteRowModelModule,
  {
    TableDropPlaceholderRow,
    mergeRowMarks,
    resolveAriaCurrent,
    resolveAriaKeyshortcuts,
    resolveRowStateClass,
    toDragHandler,
  } = noteRowHelpersModule,
  NoteRowRender = function NoteRowRender({
    canMove,
    canMoveDown,
    canMoveUp,
    canReorder,
    columns,
    dropPlacement,
    findMarks,
    handlers,
    index,
    isActive,
    isDragging,
    isFindCurrent,
    isSelected,
    model,
    note,
    reorderRail,
    showGutter,
    totalColumnCount,
  }: NoteRowProperties): JSX.Element {
    // The dev readout counts the distinct rows that ran in the current commit.
    // Its set lives on a global that exists only while the readout is mounted,
    // So the optional call costs nothing when the readout is off and the whole
    // Branch is dropped from production builds.
    if (import.meta.env.DEV) {
      const performanceRows = (
        globalThis as typeof globalThis & {
          __noteHarborPerformanceRows?: Set<number>;
        }
      ).__noteHarborPerformanceRows;

      performanceRows?.add(note.id);
    }

    const isZebra = index % 2 === 1,
      noteLabel = noteRowLabel(note),
      rowReference = function rowReference(
        element: LockedHTMLTableRowElement | null,
      ): void {
        handlers.onRowElement(note.id, element);
      },
      // Filter and find marks share one cell treatment: a term found by either
      // Should read the same way, and merging keeps a term matched by both from
      // Being marked twice.
      rowMarks = mergeRowMarks(findMarks, model.marks),
      rowClassName = function rowClassName(): string {
        return [
          "table-row-link",
          resolveRowStateClass(isZebra, "table-row-link--zebra"),
          resolveRowStateClass(isDragging, "table-row-link--dragging"),
          resolveRowStateClass(isSelected, "table-row-link--selected"),
          resolveRowStateClass(isActive, "table-row-link--active"),
          resolveRowStateClass(isFindCurrent, "table-row-link--find-current"),
        ]
          .filter(Boolean)
          .join(" ");
      };

    return (
      <>
        {dropPlacement === "before" && (
          <TableDropPlaceholderRow totalColumnCount={totalColumnCount} />
        )}
        <tr
          aria-current={resolveAriaCurrent(isFindCurrent)}
          aria-keyshortcuts={resolveAriaKeyshortcuts(reorderRail)}
          className={rowClassName()}
          data-index={index}
          onBlur={(event: LockedReactFocusEvent<LockedHTMLTableRowElement>) => {
            handlers.onRowBlur(note, event);
          }}
          onClick={(
            event: LockedReactMouseEvent<LockedHTMLTableRowElement>,
          ) => {
            handlers.onRowClick(note, event);
          }}
          onDragLeave={toDragHandler(
            (event: LockedReactDragEvent<LockedHTMLTableRowElement>) => {
              handlers.onRowDragLeave(note, event);
            },
          )}
          onDragOver={toDragHandler(
            (event: LockedReactDragEvent<LockedHTMLTableRowElement>) => {
              handlers.onRowDragOver(note, event);
            },
          )}
          onDrop={toDragHandler(
            (event: LockedReactDragEvent<LockedHTMLTableRowElement>) => {
              handlers.onRowDrop(note, event);
            },
          )}
          onFocus={() => {
            handlers.onRowFocus(note);
          }}
          onKeyDown={(
            event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
          ) => {
            handlers.onRowKeyDown(note, event);
          }}
          onMouseDown={() => {
            handlers.onRowMouseDown();
          }}
          onMouseUp={() => {
            handlers.onRowMouseUp();
          }}
          ref={rowReference}
          tabIndex={0}
        >
          {columns.map((column) => {
            const returnValue = (
              <NoteRowCell
                canMove={canMove}
                canMoveDown={canMoveDown}
                canMoveUp={canMoveUp}
                canReorder={canReorder}
                column={column}
                handlers={handlers}
                isSelected={isSelected}
                key={column.key}
                model={model}
                note={note}
                noteLabel={noteLabel}
                reorderRail={reorderRail}
                rowMarks={rowMarks}
              />
            );
            return returnValue;
          })}
          {showGutter && (
            <td aria-hidden="true" className="table-gutter-cell" />
          )}
        </tr>
        {dropPlacement === "after" && (
          <TableDropPlaceholderRow totalColumnCount={totalColumnCount} />
        )}
      </>
    );
  },
  NoteRow = memo(NoteRowRender);

export default NoteRow;
