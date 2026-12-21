import type { NamedRecord, NamedRecordDropTarget } from "./named-records";
import {
  type DragEvent as ReactDragEvent,
  type RefObject,
  useRef,
  useState,
} from "react";
import reorderIdsModule, { type DropPlacement } from "./reorder-ids";
import DRAG_PREVIEW_OFFSET from "./drag-preview";
import errorsModule from "./errors";

interface UseNamedRecordsDragOptions<T extends NamedRecord> {
  canReorder: boolean;
  onError: (message: string) => void;
  onReorder?: (ids: number[]) => void | Promise<void>;
  records: T[];
  /** Clears the table's "this focus came from a press" latch. */
  releaseFocusLatch: () => void;
  rowRefs: RefObject<Map<number, HTMLTableRowElement>>;
}

// The row drag: which row is lifted, which edge the pointer hovers, and the
// Floating clone under the pointer. A drop hands the caller the new id order
// And clears the gesture; the caller owns the record list.
const { dropPlacementAt, droppedOrder } = reorderIdsModule,
  { errorMessage } = errorsModule,
  useNamedRecordsDrag = function useNamedRecordsDrag<T extends NamedRecord>({
    canReorder,
    onError,
    onReorder,
    records,
    releaseFocusLatch,
    rowRefs,
  }: UseNamedRecordsDragOptions<T>) {
    const [draggedId, setDraggedId] = useState<number | undefined>(),
      [dropTarget, setDropTarget] = useState<
        NamedRecordDropTarget | undefined
      >(),
      // The floating clone shown under the pointer while a row is dragged.
      dragPreviewReference = useRef<HTMLElement | undefined>(undefined),
      clearPreview = function clearPreview() {
        if (!dragPreviewReference.current) {
          return;
        }

        dragPreviewReference.current.remove();
        dragPreviewReference.current = undefined;
      },
      clearDrag = function clearDrag() {
        clearPreview();
        setDraggedId(undefined);
        setDropTarget(undefined);
        // A drag can end without a mouseup over the row (Escape, a release
        // Outside the window), so release the press-suppresses-highlight latch
        // Here too.
        releaseFocusLatch();
      },
      createDragPreview = function createDragPreview(
        row: HTMLTableRowElement,
        event: ReactDragEvent<HTMLButtonElement>,
      ): void {
        const preview = row.cloneNode(true) as HTMLElement;

        preview.classList.add("table-drag-preview");
        preview.style.width = `${row.getBoundingClientRect().width}px`;
        document.body.append(preview);
        dragPreviewReference.current = preview;
        event.dataTransfer.setDragImage(
          preview,
          DRAG_PREVIEW_OFFSET,
          DRAG_PREVIEW_OFFSET,
        );
      },
      beginDrag = function beginDrag(
        recordId: number,
        event: ReactDragEvent<HTMLButtonElement>,
      ) {
        const row = rowRefs.current.get(recordId);

        clearPreview();
        event.stopPropagation();
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(recordId));

        if (row) {
          createDragPreview(row, event);
        }

        setDraggedId(recordId);
        setDropTarget({ placement: "before", recordId });
      },
      applyReorder = async function applyReorder(
        reorder: (ids: number[]) => void | Promise<void>,
        nextOrder: number[],
      ): Promise<void> {
        onError("");
        try {
          await reorder(nextOrder);
        } catch (reorderError: unknown) {
          onError(errorMessage(reorderError));
        }
      },
      updateDropTarget = function updateDropTarget(
        recordId: number,
        event: ReactDragEvent<HTMLTableRowElement>,
      ) {
        const row = rowRefs.current.get(recordId);

        if (!row) {
          return;
        }

        {
          const placement = dropPlacementAt(event, row);

          setDropTarget((current) => {
            if (
              current?.recordId === recordId &&
              current.placement === placement
            ) {
              return current;
            }
            return { placement, recordId };
          });
        }
      },
      // The placeholder is a sibling row in the tbody, so moving onto it (or a
      // Neighbour) must not clear the target — that would unmount the placeholder
      // And loop.
      leaveRow = function leaveRow(
        recordId: number,
        event: ReactDragEvent<HTMLTableRowElement>,
      ) {
        const body = event.currentTarget.closest("tbody");

        if (
          event.relatedTarget instanceof Node &&
          body?.contains(event.relatedTarget)
        ) {
          return;
        }

        setDropTarget((current) => {
          if (current?.recordId === recordId) {
            return;
          }
          return current;
        });
      },
      // Commit a drop by handing the new id order to the caller. The row keeps
      // Its key and React moves the same DOM node (and its focus) to the new slot.
      reorderAt = async function reorderAt(
        targetRecordId: number,
        placement: DropPlacement,
      ) {
        if (!canReorder || !onReorder || draggedId == undefined) {
          clearDrag();
          return;
        }

        const nextOrder = droppedOrder(records, {
          draggedId,
          placement,
          targetId: targetRecordId,
        });

        clearDrag();

        // A drop on the row's own edge, or one that lands the order where it
        // Started, must not persist a no-op.
        if (!nextOrder) {
          return;
        }

        await applyReorder(onReorder, nextOrder);
      },
      // A row's own drop already handled this, so only a drop on the placeholder
      // Reaches the tbody handler.
      handleBodyDrop = function handleBodyDrop(
        event: ReactDragEvent<HTMLTableSectionElement>,
      ) {
        if (
          event.defaultPrevented ||
          !canReorder ||
          draggedId == undefined ||
          !dropTarget
        ) {
          return;
        }

        event.preventDefault();
        void reorderAt(dropTarget.recordId, dropTarget.placement);
      },
      handleBodyDragOver = function handleBodyDragOver(
        event: ReactDragEvent<HTMLTableSectionElement>,
      ) {
        if (!canReorder || draggedId == undefined) {
          return;
        }

        event.preventDefault();
      },
      handleRowDragOver = function handleRowDragOver(
        recordId: number,
        event: ReactDragEvent<HTMLTableRowElement>,
      ) {
        if (!canReorder || draggedId == undefined) {
          return;
        }

        event.preventDefault();
        updateDropTarget(recordId, event);
      },
      handleRowDrop = function handleRowDrop(
        recordId: number,
        event: ReactDragEvent<HTMLTableRowElement>,
      ) {
        event.preventDefault();

        let value;
        if (dropTarget?.recordId === recordId) {
          value = dropTarget.placement;
        } else {
          value = dropPlacementAt(event, event.currentTarget);
        }
        void reorderAt(recordId, value);
      };

    return {
      beginDrag,
      clearDrag,
      draggedId,
      dropTarget,
      handleBodyDragOver,
      handleBodyDrop,
      handleRowDragOver,
      handleRowDrop,
      leaveRow,
    };
  };

export default useNamedRecordsDrag;
