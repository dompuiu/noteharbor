import type { NamedRecord, NamedRecordDropTarget } from "./named-records";
import reorderIdsModule, { type DropPlacement } from "./reorder-ids";
import { useRef, useState } from "react";
import DRAG_PREVIEW_OFFSET from "./drag-preview";
import errorsModule from "./errors";

interface UseNamedRecordsDragOptions<T extends NamedRecord> {
  readonly canReorder: boolean;
  readonly onError: (message: string) => void;
  readonly onReorder?: (ids: readonly number[]) => void | Promise<void>;
  readonly records: readonly T[];
  /** Clears the table's "this focus came from a press" latch. */
  readonly releaseFocusLatch: () => void;
  readonly rowRefs: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLTableRowElement>>
  >;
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
  }: UseNamedRecordsDragOptions<T>): {
    beginDrag: (
      recordId: number,
      event: LockedReactDragEvent<LockedHTMLButtonElement>,
    ) => void;
    clearDrag: () => void;
    draggedId: number | undefined;
    dropTarget: NamedRecordDropTarget | undefined;
    handleBodyDragOver: (
      event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
    ) => void;
    handleBodyDrop: (
      event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
    ) => void;
    handleRowDragOver: (
      recordId: number,
      event: LockedReactDragEvent<LockedHTMLTableRowElement>,
    ) => void;
    handleRowDrop: (
      recordId: number,
      event: LockedReactDragEvent<LockedHTMLTableRowElement>,
    ) => void;
    leaveRow: (
      recordId: number,
      event: LockedReactDragEvent<LockedHTMLTableRowElement>,
    ) => void;
  } {
    const [draggedId, setDraggedId] = useState<number | undefined>(),
      [dropTarget, setDropTarget] = useState<
        NamedRecordDropTarget | undefined
      >(),
      // The floating clone shown under the pointer while a row is dragged.
      dragPreviewReference = useRef<HTMLElement | undefined>(undefined),
      clearPreview = function clearPreview(): void {
        if (!dragPreviewReference.current) {
          return;
        }

        dragPreviewReference.current.remove();
        dragPreviewReference.current = undefined;
      },
      clearDrag = function clearDrag(): void {
        clearPreview();
        setDraggedId(undefined);
        setDropTarget(undefined);
        // A drag can end without a mouseup over the row (Escape, a release
        // Outside the window), so release the press-suppresses-highlight latch
        // Here too.
        releaseFocusLatch();
      },
      createDragPreview = function createDragPreview(
        row: LockedHTMLTableRowElement,
        event: LockedReactDragEvent<LockedHTMLButtonElement>,
      ): void {
        const preview = row.cloneNode(true);

        if (!(preview instanceof HTMLElement)) {
          return;
        }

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
        event: LockedReactDragEvent<LockedHTMLButtonElement>,
      ): void {
        const row = rowRefs.current.get(recordId);

        clearPreview();
        event.stopPropagation();
        Reflect.set(event.dataTransfer, "effectAllowed", "move");
        event.dataTransfer.setData("text/plain", String(recordId));

        if (row) {
          createDragPreview(row, event);
        }

        setDraggedId(recordId);
        setDropTarget({ placement: "before", recordId });
      },
      applyReorder = async function applyReorder(
        reorder: (ids: readonly number[]) => void | Promise<void>,
        nextOrder: readonly number[],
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
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ): void {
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
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ): void {
        const body = event.currentTarget.closest("tbody");

        if (
          event.relatedTarget instanceof Node &&
          body?.contains(event.relatedTarget) === true
        ) {
          return;
        }

        setDropTarget((current) => {
          let nextTarget = current;
          if (current?.recordId === recordId) {
            nextTarget = undefined;
          }
          return nextTarget;
        });
      },
      // Commit a drop by handing the new id order to the caller. The row keeps
      // Its key and React moves the same DOM node (and its focus) to the new slot.
      reorderAt = async function reorderAt(
        targetRecordId: number,
        placement: DropPlacement,
      ): Promise<void> {
        if (!canReorder || !onReorder || draggedId === undefined) {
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
        event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
      ): void {
        if (
          event.defaultPrevented ||
          !canReorder ||
          draggedId === undefined ||
          !dropTarget
        ) {
          return;
        }

        event.preventDefault();
        void reorderAt(dropTarget.recordId, dropTarget.placement);
      },
      handleBodyDragOver = function handleBodyDragOver(
        event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
      ): void {
        if (!canReorder || draggedId === undefined) {
          return;
        }

        event.preventDefault();
      },
      handleRowDragOver = function handleRowDragOver(
        recordId: number,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ): void {
        if (!canReorder || draggedId === undefined) {
          return;
        }

        event.preventDefault();
        updateDropTarget(recordId, event);
      },
      handleRowDrop = function handleRowDrop(
        recordId: number,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ): void {
        event.preventDefault();

        let value = dropPlacementAt(event, event.currentTarget);
        if (dropTarget?.recordId === recordId) {
          value = dropTarget.placement;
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
