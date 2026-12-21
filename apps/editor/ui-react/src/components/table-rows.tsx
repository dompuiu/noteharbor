import {
  type DragEvent as ReactDragEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import DRAG_PREVIEW_OFFSET from "../lib/drag-preview";
import type DomainTypes from "../types/domain";
import NoteRow from "./note-row";
import type TableViewTypes from "../types/table-view";

interface TableRowsProps {
  activeNoteId: number | undefined;
  canMove: boolean;
  canReorder: boolean;
  columns: DomainTypes.TableColumn[];
  dragStateRef: RefObject<TableViewTypes.DragState>;
  emptyContent: ReactNode;
  findCurrentNoteId: number | undefined;
  findMarksByNoteId: {
    get: (noteId: number) => Record<string, string[]> | undefined;
  };
  handlers: TableViewTypes.RowHandlers;
  notes: DomainTypes.Note[];
  onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  reorderRail: boolean;
  rowElementFor: (noteId: number) => HTMLTableRowElement | undefined;
  rowModelsByNoteId: {
    get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  selectedIdSet: { has: (noteId: number) => boolean };
  showGutter: boolean;
  topSpacerHeight: number;
  bottomSpacerHeight: number;
  totalColumnCount: number;
  virtualRows: { index: number }[];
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
const placementForEvent = function placementForEvent(
    event: ReactDragEvent<HTMLTableRowElement>,
    row: HTMLTableRowElement,
  ): TableViewTypes.DropPlacement {
    const bounds = row.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) {
      return "before";
    }
    return "after";
  },
  createDragPreview = function createDragPreview(
    row: HTMLTableRowElement,
  ): HTMLTableElement {
    // A cloned <tr> only lays out inside a table, and its <colgroup>
    // Carries the column widths the real row was painted with. Wrap both
    // So the drag image keeps the row's geometry.
    const preview = document.createElement("table"),
      sourceColumns = row.closest("table")?.querySelector("colgroup");

    preview.classList.add("table-drag-preview");
    preview.setAttribute("aria-hidden", "true");
    preview.style.width = `${row.getBoundingClientRect().width}px`;

    if (sourceColumns) {
      preview.append(sourceColumns.cloneNode(true));
    }

    preview.createTBody().append(row.cloneNode(true));
    document.body.append(preview);
    return preview;
  },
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
  }: TableRowsProps) {
    const [drag, setDrag] = useState<TableViewTypes.DragState>(() => ({
        draggedNoteId: undefined,
        dropTarget: undefined,
      })),
      dragPreviewRef = useRef<HTMLTableElement | undefined>(undefined),
      // The drag handlers have to keep their identity for the row memo boundary to
      // Hold, so they read the latest props and drag state through refs instead of
      // Closing over them.
      latestPropsRef = useRef({
        canReorder,
        onReorder,
        rowElementFor,
      });
    useEffect(() => {
      latestPropsRef.current = { canReorder, onReorder, rowElementFor };
    });

    {
      const clearDragPreview = function clearDragPreview() {
          if (!dragPreviewRef.current) {
            return;
          }

          dragPreviewRef.current.remove();
          dragPreviewRef.current = undefined;
        },
        setDragState = function setDragState(next: TableViewTypes.DragState) {
          dragStateRef.current = next;
          setDrag(next);
        },
        clearDrag = function clearDrag() {
          clearDragPreview();
          setDragState({ draggedNoteId: undefined, dropTarget: undefined });
        },
        moveDropTarget = function moveDropTarget(
          noteId: number,
          event: ReactDragEvent<HTMLTableRowElement>,
        ) {
          const row = latestPropsRef.current.rowElementFor(noteId);

          if (!row) {
            return;
          }

          {
            const placement = placementForEvent(event, row),
              current = dragStateRef.current.dropTarget;

            if (current?.noteId === noteId && current.placement === placement) {
              return;
            }

            setDragState({
              draggedNoteId: dragStateRef.current.draggedNoteId,
              dropTarget: { noteId, placement },
            });
          }
        },
        onDragStart = function onDragStart(
          note: DomainTypes.Note,
          event: ReactDragEvent<HTMLButtonElement>,
        ) {
          const row = latestPropsRef.current.rowElementFor(note.id);

          clearDragPreview();
          event.stopPropagation();
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", String(note.id));

          if (row) {
            const preview = createDragPreview(row);

            dragPreviewRef.current = preview;
            event.dataTransfer.setDragImage(
              preview,
              DRAG_PREVIEW_OFFSET,
              DRAG_PREVIEW_OFFSET,
            );
          }

          setDragState({
            draggedNoteId: note.id,
            dropTarget: { noteId: note.id, placement: "before" },
          });
        },
        onRowDragOver = function onRowDragOver(
          note: DomainTypes.Note,
          event: ReactDragEvent<HTMLTableRowElement>,
        ) {
          if (
            !latestPropsRef.current.canReorder ||
            dragStateRef.current.draggedNoteId == undefined
          ) {
            return;
          }

          event.preventDefault();
          moveDropTarget(note.id, event);
        },
        onRowDragLeave = function onRowDragLeave(
          note: DomainTypes.Note,
          event: ReactDragEvent<HTMLTableRowElement>,
        ) {
          // The drop placeholder is a sibling row inserted into this same tbody, so
          // Moving the pointer onto it (or onto a neighbouring row) must not clear
          // The target. Clearing it would unmount the placeholder, drop the pointer
          // Back on this row, and re-insert the placeholder — a loop that makes the
          // Rows flicker. Only a move that leaves the body entirely clears it.
          const body = event.currentTarget.closest("tbody");

          if (
            event.relatedTarget instanceof Node &&
            body?.contains(event.relatedTarget)
          ) {
            return;
          }

          if (dragStateRef.current.dropTarget?.noteId !== note.id) {
            return;
          }

          setDragState({
            draggedNoteId: dragStateRef.current.draggedNoteId,
            dropTarget: undefined,
          });
        },
        reorderOver = function reorderOver(
          targetNoteId: number,
          placement: TableViewTypes.DropPlacement,
        ) {
          const { draggedNoteId } = dragStateRef.current;

          clearDrag();
          void latestPropsRef.current.onReorder(
            draggedNoteId,
            targetNoteId,
            placement,
          );
        },
        onRowDrop = function onRowDrop(
          note: DomainTypes.Note,
          event: ReactDragEvent<HTMLTableRowElement>,
        ) {
          event.preventDefault();
          const { dropTarget } = dragStateRef.current;
          let nextPlacement: TableViewTypes.DropPlacement;
          if (dropTarget?.noteId === note.id) {
            nextPlacement = dropTarget.placement;
          } else {
            if (
              event.clientY <
              event.currentTarget.getBoundingClientRect().top +
                event.currentTarget.getBoundingClientRect().height / 2
            ) {
              nextPlacement = "before";
            } else {
              nextPlacement = "after";
            }
          }

          reorderOver(note.id, nextPlacement);
        },
        onBodyDragOver = function onBodyDragOver(
          event: ReactDragEvent<HTMLTableSectionElement>,
        ) {
          if (
            !latestPropsRef.current.canReorder ||
            dragStateRef.current.draggedNoteId == undefined
          ) {
            return;
          }

          event.preventDefault();
        },
        onBodyDrop = function onBodyDrop(
          event: ReactDragEvent<HTMLTableSectionElement>,
        ) {
          const { draggedNoteId, dropTarget } = dragStateRef.current;

          // A row or the placeholder already handled this drop.
          if (
            event.defaultPrevented ||
            !latestPropsRef.current.canReorder ||
            draggedNoteId == undefined ||
            !dropTarget
          ) {
            return;
          }

          event.preventDefault();
          reorderOver(dropTarget.noteId, dropTarget.placement);
        },
        onDragEnd = function onDragEnd() {
          clearDrag();
        },
        dragHandlers = {
          body: { onDragOver: onBodyDragOver, onDrop: onBodyDrop },
          row: {
            onDragEnd,
            onDragStart,
            onRowDragLeave,
            onRowDragOver,
            onRowDrop,
          },
        };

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
                let dropPlacement;
                if (drag.dropTarget && drag.dropTarget.noteId === note.id) {
                  dropPlacement = drag.dropTarget.placement;
                } else {
                  dropPlacement = undefined;
                }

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
    }
  };

export default TableRows;
