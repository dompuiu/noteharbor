/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Drag controller owns one active drag, its preview and drop target for the rows body. */
import { type Accessor, createSignal } from "solid-js";
import DRAG_PREVIEW_OFFSET from "./drag-preview";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface UseTableRowsDragOptions {
  readonly canReorder: () => boolean;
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

interface DragBodyHandlers {
  readonly onDragOver: (event: LockedDOMDragEvent) => void;
  readonly onDrop: (event: LockedDOMDragEvent) => void;
}

type DropTarget = TableViewTypes.DragState["dropTarget"];

interface TableRowsDragResult {
  readonly dragHandlers: Readonly<{ readonly body: DragBodyHandlers }> &
    Readonly<{ readonly row: TableViewTypes.DragRowHandlers }>;
  readonly draggedNoteId: Accessor<number | undefined>;
  readonly dropTarget: Accessor<DropTarget>;
}

const emptyDragState = function emptyDragState(): TableViewTypes.DragState {
    return { draggedNoteId: undefined, dropTarget: undefined };
  },
  placementForEvent = function placementForEvent(
    event: Readonly<{ readonly clientY: number }>,
    row: Readonly<{
      readonly getBoundingClientRect: () => Readonly<{
        readonly height: number;
        readonly top: number;
      }>;
    }>,
  ): TableViewTypes.DropPlacement {
    const bounds = row.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) {
      return "before";
    }
    return "after";
  },
  tbodyForTarget = function tbodyForTarget(
    target: unknown,
  ): Element | undefined {
    if (!(target instanceof Element)) {
      return undefined;
    }
    return target.closest("tbody") ?? undefined;
  },
  createDragPreview = function createDragPreview(
    row: LockedHTMLTableRowElement,
  ): HTMLTableElement {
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
  previewElement = function previewElement(
    row: LockedHTMLTableRowElement | undefined,
  ): HTMLTableElement | undefined {
    if (!row) {
      return undefined;
    }
    return createDragPreview(row);
  },
  useTableRowsDrag = function useTableRowsDrag(
    options: Readonly<UseTableRowsDragOptions>,
  ): TableRowsDragResult {
    const [draggedNoteId, setDraggedNoteId] = createSignal<
        number | undefined
      >(),
      [dropTarget, setDropTarget] = createSignal<DropTarget>(),
      previewReference: { current?: HTMLTableElement } = {},
      setDragState = function setDragState(
        next: TableViewTypes.DragState,
      ): void {
        Reflect.set(options.dragStateRef, "current", next);
        setDraggedNoteId(next.draggedNoteId);
        setDropTarget(next.dropTarget);
      },
      clearPreview = function clearPreview(): void {
        previewReference.current?.remove();
        previewReference.current = undefined;
      },
      clearDrag = function clearDrag(): void {
        clearPreview();
        setDragState(emptyDragState());
      },
      reorder = function reorder(
        targetNoteId: number,
        placement: TableViewTypes.DropPlacement,
      ): void {
        const { draggedNoteId } = options.dragStateRef.current;
        clearDrag();
        void options.onReorder(draggedNoteId, targetNoteId, placement);
      },
      updateRowDrag = function updateRowDrag(
        note: DomainTypes.Note,
        event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
        row: LockedHTMLTableRowElement,
      ): void {
        const placement = placementForEvent(event, row),
          current = options.dragStateRef.current.dropTarget;
        if (current?.noteId === note.id && current.placement === placement) {
          return;
        }
        setDragState({
          draggedNoteId: options.dragStateRef.current.draggedNoteId,
          dropTarget: { noteId: note.id, placement },
        });
      },
      rowDragOver = function rowDragOver(
        note: DomainTypes.Note,
        event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
      ): void {
        if (
          !options.canReorder() ||
          options.dragStateRef.current.draggedNoteId === undefined
        ) {
          return;
        }
        event.preventDefault();
        const row = options.rowElementFor(note.id);
        if (!row) {
          return;
        }
        updateRowDrag(note, event, row);
      },
      rowDragLeave = function rowDragLeave(
        note: DomainTypes.Note,
        event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
      ): void {
        const body = tbodyForTarget(event.currentTarget),
          isLeaving = !(
            event.relatedTarget instanceof Node &&
            body?.contains(event.relatedTarget) === true
          );
        if (
          !isLeaving ||
          options.dragStateRef.current.dropTarget?.noteId !== note.id
        ) {
          return;
        }
        setDragState({
          draggedNoteId: options.dragStateRef.current.draggedNoteId,
          dropTarget: undefined,
        });
      },
      rowDrop = function rowDrop(
        note: DomainTypes.Note,
        event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
      ): void {
        event.preventDefault();
        const { currentTarget } = event,
          { dropTarget } = options.dragStateRef.current;
        if (dropTarget?.noteId === note.id) {
          reorder(note.id, dropTarget.placement);
          return;
        }
        if (currentTarget instanceof Element) {
          reorder(note.id, placementForEvent(event, currentTarget));
          return;
        }
        reorder(note.id, "after");
      },
      bodyDragOver = function bodyDragOver(event: LockedDOMDragEvent): void {
        if (
          !options.canReorder() ||
          options.dragStateRef.current.draggedNoteId === undefined
        ) {
          return;
        }
        event.preventDefault();
      },
      bodyDrop = function bodyDrop(event: LockedDOMDragEvent): void {
        const { draggedNoteId, dropTarget } = options.dragStateRef.current;
        if (
          event.defaultPrevented ||
          !options.canReorder() ||
          draggedNoteId === undefined ||
          !dropTarget
        ) {
          return;
        }
        event.preventDefault();
        reorder(dropTarget.noteId, dropTarget.placement);
      },
      attachDragPreview = function attachDragPreview(
        transfer: LockedDataTransfer,
        noteId: number,
      ): void {
        const preview = previewElement(options.rowElementFor(noteId));
        if (!preview) {
          return;
        }
        previewReference.current = preview;
        transfer.setDragImage(
          preview,
          DRAG_PREVIEW_OFFSET,
          DRAG_PREVIEW_OFFSET,
        );
      },
      startNoteDrag = function startNoteDrag(
        note: DomainTypes.Note,
        event: LockedDOMDragEvent<LockedHTMLButtonElement>,
      ): void {
        clearPreview();
        event.stopPropagation();
        const transfer = event.dataTransfer;
        if (!transfer) {
          return;
        }
        Reflect.set(transfer, "effectAllowed", "move");
        transfer.setData("text/plain", String(note.id));
        attachDragPreview(transfer, note.id);
        setDragState({
          draggedNoteId: note.id,
          dropTarget: { noteId: note.id, placement: "before" },
        });
      },
      rowHandlers: TableViewTypes.DragRowHandlers = {
        onDragEnd: (): void => {
          clearDrag();
        },
        onDragStart: startNoteDrag,
        onRowDragLeave: rowDragLeave,
        onRowDragOver: rowDragOver,
        onRowDrop: rowDrop,
      };

    return {
      dragHandlers: {
        body: { onDragOver: bodyDragOver, onDrop: bodyDrop },
        row: rowHandlers,
      },
      draggedNoteId,
      dropTarget,
    };
  };

export default useTableRowsDrag;
