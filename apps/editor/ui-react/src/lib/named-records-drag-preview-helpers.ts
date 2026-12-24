import type { Dispatch, SetStateAction } from "react";
import type { NamedRecord, NamedRecordDropTarget } from "./named-records";
import DRAG_PREVIEW_OFFSET from "./drag-preview";
import errorsModule from "./errors";

interface NamedRecordsDragPreviewContext {
  readonly dragPreviewReference: LockedReferenceObject<
    LockedHTMLElement | undefined
  >;
  readonly releaseFocusLatch: () => void;
  readonly setDraggedId: Dispatch<SetStateAction<number | undefined>>;
  readonly setDropTarget: Dispatch<
    SetStateAction<NamedRecordDropTarget | undefined>
  >;
}

interface NamedRecordsDropContext {
  readonly setDropTarget: Dispatch<
    SetStateAction<NamedRecordDropTarget | undefined>
  >;
}

interface NamedRecordsDragBeginContext<
  T extends NamedRecord,
> extends NamedRecordsDragPreviewContext {
  readonly rowRefs: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLTableRowElement>>
  >;
  readonly records: readonly T[];
}

const { errorMessage } = errorsModule,
  applyNamedRecordsReorder = async function applyNamedRecordsReorder(
    reorder: (ids: readonly number[]) => void | Promise<void>,
    nextOrder: readonly number[],
    onError: (message: string) => void,
  ): Promise<void> {
    onError("");
    try {
      await reorder(nextOrder);
    } catch (reorderError: unknown) {
      onError(errorMessage(reorderError));
    }
  },
  withoutNamedRecordsDropTarget = function withoutNamedRecordsDropTarget(
    current: NamedRecordDropTarget | undefined,
    recordId: number,
  ): NamedRecordDropTarget | undefined {
    let nextTarget = current;
    if (current?.recordId === recordId) {
      nextTarget = undefined;
    }
    return nextTarget;
  },
  isLeavingNamedRecordsRow = function isLeavingNamedRecordsRow(
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): boolean {
    const body = event.currentTarget.closest("tbody");
    return (
      event.relatedTarget instanceof Node &&
      body?.contains(event.relatedTarget) === true
    );
  },
  leaveNamedRecordsRow = function leaveNamedRecordsRow(
    context: Readonly<NamedRecordsDropContext>,
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): void {
    if (isLeavingNamedRecordsRow(event)) {
      return;
    }

    context.setDropTarget((current) =>
      withoutNamedRecordsDropTarget(current, recordId),
    );
  },
  clearDragPreview = function clearDragPreview(
    previewReference: LockedReferenceObject<LockedHTMLElement | undefined>,
  ): void {
    if (!previewReference.current) {
      return;
    }

    previewReference.current.remove();
    Reflect.set(previewReference, "current", undefined);
  },
  createDragPreview = function createDragPreview(
    previewReference: LockedReferenceObject<LockedHTMLElement | undefined>,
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
    Reflect.set(previewReference, "current", preview);
    event.dataTransfer.setDragImage(
      preview,
      DRAG_PREVIEW_OFFSET,
      DRAG_PREVIEW_OFFSET,
    );
  },
  clearNamedRecordsDrag = function clearNamedRecordsDrag(
    context: Readonly<NamedRecordsDragPreviewContext>,
  ): void {
    clearDragPreview(context.dragPreviewReference);
    context.setDraggedId(undefined);
    context.setDropTarget(undefined);
    // A drag can end without a mouseup over the row (Escape, a release
    // Outside the window), so release the press-suppresses-highlight latch
    // Here too.
    context.releaseFocusLatch();
  },
  beginNamedRecordsDrag = function beginNamedRecordsDrag<T extends NamedRecord>(
    recordId: number,
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
    context: Readonly<NamedRecordsDragBeginContext<T>>,
  ): void {
    const row = context.rowRefs.current.get(recordId);
    clearDragPreview(context.dragPreviewReference);
    event.stopPropagation();
    Reflect.set(event.dataTransfer, "effectAllowed", "move");
    event.dataTransfer.setData("text/plain", String(recordId));
    if (row) {
      createDragPreview(context.dragPreviewReference, row, event);
    }
    context.setDraggedId(recordId);
    context.setDropTarget({ placement: "before", recordId });
  },
  namedRecordsDragPreviewHelpersModule = {
    applyNamedRecordsReorder,
    beginNamedRecordsDrag,
    clearNamedRecordsDrag,
    leaveNamedRecordsRow,
  };

export default namedRecordsDragPreviewHelpersModule;
