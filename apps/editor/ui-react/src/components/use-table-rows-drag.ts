import { useEffect, useRef, useState } from "react";
import DRAG_PREVIEW_OFFSET from "../lib/drag-preview";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import tableRowsDragModule from "./table-rows-drag";

interface TableRowsDragOptions {
  readonly canReorder: boolean;
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly rowElementFor: (
    noteId: number,
  ) => LockedHTMLTableRowElement | undefined;
}

interface TableRowsDragResult {
  readonly drag: TableViewTypes.DragState;
  readonly dragHandlers: {
    readonly body: {
      readonly onDragOver: (
        event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
      ) => void;
      readonly onDrop: (
        event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
      ) => void;
    };
    readonly row: TableViewTypes.DragRowHandlers;
  };
}

const { createDragPreview, placementForEvent } = tableRowsDragModule,
  useTableRowsDrag = function useTableRowsDrag({
    canReorder,
    dragStateRef,
    onReorder,
    rowElementFor,
  }: TableRowsDragOptions): TableRowsDragResult {
    const [drag, setDrag] = useState<TableViewTypes.DragState>(() => {
        const returnValue = {
          draggedNoteId: undefined,
          dropTarget: undefined,
        };
        return returnValue;
      }),
      dragPreviewReference = useRef<HTMLTableElement | undefined>(undefined),
      // The drag handlers have to keep their identity for the row memo boundary to
      // Hold, so they read the latest props and drag state through refs instead of
      // Closing over them.
      latestPropertiesReference = useRef({
        canReorder,
        onReorder,
        rowElementFor,
      });
    useEffect(() => {
      latestPropertiesReference.current = {
        canReorder,
        onReorder,
        rowElementFor,
      };
    });

    {
      const clearDragPreview = function clearDragPreview(): void {
          if (!dragPreviewReference.current) {
            return;
          }

          dragPreviewReference.current.remove();
          dragPreviewReference.current = undefined;
        },
        setDragState = function setDragState(
          next: TableViewTypes.DragState,
        ): void {
          Reflect.set(dragStateRef, "current", next);
          setDrag(next);
        },
        clearDrag = function clearDrag(): void {
          clearDragPreview();
          setDragState({ draggedNoteId: undefined, dropTarget: undefined });
        },
        moveDropTarget = function moveDropTarget(
          noteId: number,
          event: LockedReactDragEvent<LockedHTMLTableRowElement>,
        ): void {
          const row = latestPropertiesReference.current.rowElementFor(noteId);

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
          event: LockedReactDragEvent<LockedHTMLButtonElement>,
        ): void {
          const row = latestPropertiesReference.current.rowElementFor(note.id);

          clearDragPreview();
          event.stopPropagation();
          Reflect.set(event.dataTransfer, "effectAllowed", "move");
          event.dataTransfer.setData("text/plain", String(note.id));

          if (row) {
            const preview = createDragPreview(row);

            dragPreviewReference.current = preview;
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
          event: LockedReactDragEvent<LockedHTMLTableRowElement>,
        ): void {
          if (
            !latestPropertiesReference.current.canReorder ||
            dragStateRef.current.draggedNoteId === undefined
          ) {
            return;
          }

          event.preventDefault();
          moveDropTarget(note.id, event);
        },
        onRowDragLeave = function onRowDragLeave(
          note: DomainTypes.Note,
          event: LockedReactDragEvent<LockedHTMLTableRowElement>,
        ): void {
          // The drop placeholder is a sibling row inserted into this same tbody, so
          // Moving the pointer onto it (or onto a neighbouring row) must not clear
          // The target. Clearing it would unmount the placeholder, drop the pointer
          // Back on this row, and re-insert the placeholder — a loop that makes the
          // Rows flicker. Only a move that leaves the body entirely clears it.
          const body = event.currentTarget.closest("tbody");

          if (
            event.relatedTarget instanceof Node &&
            body?.contains(event.relatedTarget) === true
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
        ): void {
          const { draggedNoteId } = dragStateRef.current;

          clearDrag();
          void latestPropertiesReference.current.onReorder(
            draggedNoteId,
            targetNoteId,
            placement,
          );
        },
        onRowDrop = function onRowDrop(
          note: DomainTypes.Note,
          event: LockedReactDragEvent<LockedHTMLTableRowElement>,
        ): void {
          event.preventDefault();
          const { dropTarget } = dragStateRef.current;
          let nextPlacement: TableViewTypes.DropPlacement = "after";
          if (dropTarget?.noteId === note.id) {
            nextPlacement = dropTarget.placement;
          } else if (
            event.clientY <
            event.currentTarget.getBoundingClientRect().top +
              event.currentTarget.getBoundingClientRect().height / 2
          ) {
            nextPlacement = "before";
          }

          reorderOver(note.id, nextPlacement);
        },
        onBodyDragOver = function onBodyDragOver(
          event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
        ): void {
          if (
            !latestPropertiesReference.current.canReorder ||
            dragStateRef.current.draggedNoteId === undefined
          ) {
            return;
          }

          event.preventDefault();
        },
        onBodyDrop = function onBodyDrop(
          event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
        ): void {
          const { draggedNoteId, dropTarget } = dragStateRef.current;

          // A row or the placeholder already handled this drop.
          if (
            event.defaultPrevented ||
            !latestPropertiesReference.current.canReorder ||
            draggedNoteId === undefined ||
            !dropTarget
          ) {
            return;
          }

          event.preventDefault();
          reorderOver(dropTarget.noteId, dropTarget.placement);
        },
        onDragEnd = function onDragEnd(): void {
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
      return { drag, dragHandlers };
    }
  };

export default useTableRowsDrag;
