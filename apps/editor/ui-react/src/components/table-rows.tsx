import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import NoteRow from "./note-row";
import type TableViewTypes from "../types/table-view";
import tableRowsDragModule from "./table-rows-drag";
import useTableRowsDrag from "./use-table-rows-drag";

interface TableRowsProperties {
  readonly activeNoteId: number | undefined;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly emptyContent: LockedReactNode;
  readonly findCurrentNoteId: number | undefined;
  readonly findMarksByNoteId: {
    readonly get: (
      noteId: number,
    ) => Record<string, readonly string[]> | undefined;
  };
  readonly handlers: TableViewTypes.RowHandlers;
  readonly notes: readonly DomainTypes.Note[];
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly reorderRail: boolean;
  readonly rowElementFor: (
    noteId: number,
  ) => LockedHTMLTableRowElement | undefined;
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  readonly selectedIdSet: { readonly has: (noteId: number) => boolean };
  readonly showGutter: boolean;
  readonly topSpacerHeight: number;
  readonly bottomSpacerHeight: number;
  readonly totalColumnCount: number;
  readonly virtualRows: readonly { readonly index: number }[];
}

// The note rows, together with the drag-and-drop feedback that only ever
// Concerns a row or two.
//
// Reorder feedback is row state: lifting a note and moving it over another row
// Repaints those rows, not the table body. Keeping it here, below the header,
// The column widths and the virtualizer, is what stops a drag from rebuilding
// The whole table on every dragover. This component is the only writer of that
// State; the ref the screen hands down is a synchronous mirror of it, because
// The shell's edge auto-scroll has to know a drag is running without the table
// Re-rendering. The shell listener stays on the shell: it is the only place
// That sees a drag over the sticky header, which is exactly where a drag pauses
// To scroll up.
const { dropPlacementFor } = tableRowsDragModule,
  TableRows = function TableRows({
    activeNoteId,
    canMove,
    canReorder,
    columns,
    dragStateRef,
    emptyContent,
    findCurrentNoteId,
    findMarksByNoteId,
    handlers,
    notes,
    onReorder,
    reorderRail,
    rowElementFor,
    rowModelsByNoteId,
    selectedIdSet,
    showGutter,
    topSpacerHeight,
    bottomSpacerHeight,
    totalColumnCount,
    virtualRows,
  }: TableRowsProperties): JSX.Element {
    const { drag, dragHandlers } = useTableRowsDrag({
      canReorder,
      dragStateRef,
      onReorder,
      rowElementFor,
    });

    // Spreading the stable screen handlers keeps the object the rows receive
    // Identical between commits that change nothing about the rows.
    {
      const rowHandlers: TableViewTypes.RowHandlers &
        TableViewTypes.DragRowHandlers = {
        ...handlers,
        ...dragHandlers.row,
      };

      return (
        <tbody {...dragHandlers.body}>
          {Boolean(topSpacerHeight) && (
            <tr aria-hidden="true" className="table-spacer-row">
              <td
                colSpan={totalColumnCount}
                style={{ height: topSpacerHeight }}
              />
            </tr>
          )}
          {emptyContent}
          {virtualRows.map((virtualRow) => {
            const note = notes[virtualRow.index],
              model = rowModelsByNoteId.get(note.id);

            if (!model) {
              throw new Error(`Missing row model for note ${note.id}`);
            }

            {
              const dropPlacement = dropPlacementFor(drag.dropTarget, note.id);

              return (
                <NoteRow
                  canMove={canMove}
                  canMoveDown={virtualRow.index < notes.length - 1}
                  canMoveUp={virtualRow.index > 0}
                  canReorder={canReorder}
                  columns={columns}
                  dropPlacement={dropPlacement}
                  findMarks={findMarksByNoteId.get(note.id) ?? undefined}
                  handlers={rowHandlers}
                  index={virtualRow.index}
                  isActive={activeNoteId === note.id}
                  isDragging={drag.draggedNoteId === note.id}
                  isFindCurrent={findCurrentNoteId === note.id}
                  isSelected={selectedIdSet.has(note.id)}
                  key={note.id}
                  model={model}
                  note={note}
                  reorderRail={reorderRail}
                  showGutter={showGutter}
                  totalColumnCount={totalColumnCount}
                />
              );
            }
          })}
          {Boolean(bottomSpacerHeight) && (
            <tr aria-hidden="true" className="table-spacer-row">
              <td
                colSpan={totalColumnCount}
                style={{ height: bottomSpacerHeight }}
              />
            </tr>
          )}
        </tbody>
      );
    }
  };

export default TableRows;
