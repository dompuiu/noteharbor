import DRAG_PREVIEW_OFFSET from "../lib/drag-preview";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import tableRowsDragModule from "./table-rows-drag";

interface DragProperties {
  readonly canReorder: boolean;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly rowElementFor: (
    noteId: number,
  ) => LockedHTMLTableRowElement | undefined;
}

interface DragHandlerInput {
  readonly dragPreviewReference: {
    readonly current: LockedHTMLTableElement | undefined;
  };
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly latestPropertiesReference: { readonly current: DragProperties };
  readonly setDrag: (next: TableViewTypes.DragState) => void;
}

interface DropTargetUpdate {
  readonly event: LockedReactDragEvent<LockedHTMLTableRowElement>;
  readonly input: DragHandlerInput;
  readonly noteId: number;
  readonly row: LockedHTMLTableRowElement;
}

const { createDragPreview, placementForEvent } = tableRowsDragModule,
  createEmptyDragState =
    function createEmptyDragState(): TableViewTypes.DragState {
      return { draggedNoteId: undefined, dropTarget: undefined };
    },
  clearDragPreview = function clearDragPreview(input: DragHandlerInput): void {
    const preview = input.dragPreviewReference.current;
    if (!preview) {
      return;
    }
    preview.remove();
    Reflect.set(input.dragPreviewReference, "current", undefined);
  },
  setDragState = function setDragState(
    input: DragHandlerInput,
    next: TableViewTypes.DragState,
  ): void {
    Reflect.set(input.dragStateRef, "current", next);
    input.setDrag(next);
  },
  clearDrag = function clearDrag(input: DragHandlerInput): void {
    clearDragPreview(input);
    setDragState(input, createEmptyDragState());
  },
  applyDropTarget = function applyDropTarget(update: DropTargetUpdate): void {
    const { event, input, noteId, row } = update,
      placement = placementForEvent(event, row),
      current = input.dragStateRef.current.dropTarget;
    if (current?.noteId === noteId && current.placement === placement) {
      return;
    }
    setDragState(input, {
      draggedNoteId: input.dragStateRef.current.draggedNoteId,
      dropTarget: { noteId, placement },
    });
  },
  moveDropTarget = function moveDropTarget(
    input: DragHandlerInput,
    noteId: number,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): void {
    const row = input.latestPropertiesReference.current.rowElementFor(noteId);
    if (!row) {
      return;
    }
    applyDropTarget({ event, input, noteId, row });
  },
  attachDragPreview = function attachDragPreview(
    input: DragHandlerInput,
    row: LockedHTMLTableRowElement | undefined,
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
  ): void {
    if (!row) {
      return;
    }
    const preview = createDragPreview(row);
    Reflect.set(input.dragPreviewReference, "current", preview);
    event.dataTransfer.setDragImage(
      preview,
      DRAG_PREVIEW_OFFSET,
      DRAG_PREVIEW_OFFSET,
    );
  },
  startDrag = function startDrag(
    input: DragHandlerInput,
    note: DomainTypes.Note,
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
  ): void {
    const row = input.latestPropertiesReference.current.rowElementFor(note.id);
    clearDragPreview(input);
    event.stopPropagation();
    Reflect.set(event.dataTransfer, "effectAllowed", "move");
    event.dataTransfer.setData("text/plain", String(note.id));
    attachDragPreview(input, row, event);
    setDragState(input, {
      draggedNoteId: note.id,
      dropTarget: { noteId: note.id, placement: "before" },
    });
  },
  rowDragOver = function rowDragOver(
    input: DragHandlerInput,
    note: DomainTypes.Note,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): void {
    if (
      !input.latestPropertiesReference.current.canReorder ||
      input.dragStateRef.current.draggedNoteId === undefined
    ) {
      return;
    }
    event.preventDefault();
    moveDropTarget(input, note.id, event);
  },
  // The drop placeholder is a sibling row inserted into this same tbody, so
  // Moving the pointer onto it (or onto a neighbouring row) must not clear
  // The target. Clearing it would unmount the placeholder, drop the pointer
  // Back on this row, and re-insert the placeholder — a loop that makes the
  // Rows flicker. Only a move that leaves the body entirely clears it.
  isLeavingBody = function isLeavingBody(
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): boolean {
    const body = event.currentTarget.closest("tbody");
    return !(
      event.relatedTarget instanceof Node &&
      body?.contains(event.relatedTarget) === true
    );
  },
  rowDragLeave = function rowDragLeave(
    input: DragHandlerInput,
    note: DomainTypes.Note,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): void {
    if (
      !isLeavingBody(event) ||
      input.dragStateRef.current.dropTarget?.noteId !== note.id
    ) {
      return;
    }
    setDragState(input, {
      draggedNoteId: input.dragStateRef.current.draggedNoteId,
      dropTarget: undefined,
    });
  },
  reorderOver = function reorderOver(
    input: DragHandlerInput,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ): void {
    const { draggedNoteId } = input.dragStateRef.current;
    clearDrag(input);
    void input.latestPropertiesReference.current.onReorder(
      draggedNoteId,
      targetNoteId,
      placement,
    );
  },
  dropPlacementForRow = function dropPlacementForRow(
    noteId: number,
    dropTarget: TableViewTypes.DragState["dropTarget"],
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): TableViewTypes.DropPlacement {
    if (dropTarget?.noteId === noteId) {
      return dropTarget.placement;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) {
      return "before";
    }
    return "after";
  },
  rowDrop = function rowDrop(
    input: DragHandlerInput,
    note: DomainTypes.Note,
    event: LockedReactDragEvent<LockedHTMLTableRowElement>,
  ): void {
    event.preventDefault();
    const { dropTarget } = input.dragStateRef.current,
      nextPlacement = dropPlacementForRow(note.id, dropTarget, event);
    reorderOver(input, note.id, nextPlacement);
  },
  bodyDragOver = function bodyDragOver(
    input: DragHandlerInput,
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ): void {
    if (
      !input.latestPropertiesReference.current.canReorder ||
      input.dragStateRef.current.draggedNoteId === undefined
    ) {
      return;
    }
    event.preventDefault();
  },
  // A row or the placeholder already handled this drop.
  bodyDrop = function bodyDrop(
    input: DragHandlerInput,
    event: LockedReactDragEvent<LockedHTMLTableSectionElement>,
  ): void {
    const { draggedNoteId, dropTarget } = input.dragStateRef.current;
    if (
      event.defaultPrevented ||
      !input.latestPropertiesReference.current.canReorder ||
      draggedNoteId === undefined ||
      !dropTarget
    ) {
      return;
    }
    event.preventDefault();
    reorderOver(input, dropTarget.noteId, dropTarget.placement);
  },
  tableRowsDragActionsModule = {
    bodyDragOver,
    bodyDrop,
    clearDrag,
    rowDragLeave,
    rowDragOver,
    rowDrop,
    startDrag,
  };

export default tableRowsDragActionsModule;
