import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import domTypeGuards from "./dom-guards";

type RowHandlers = TableViewTypes.RowHandlers;

interface RowHandlerOptions {
  readonly applyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly handleCopyNoteDetails: (note: DomainTypes.Note) => void;
  readonly handleDeleteNote: (noteId: number) => Promise<boolean>;
  readonly handleRowReorder: (noteId: number, direction: number) => void;
  readonly hideThumbPreview: (noteId: number) => void;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly mouseFocusSuppressRef: LockedReferenceObject<boolean>;
  readonly openCreateNoteAfter: (referenceNoteId: number) => void;
  readonly openEditor: (noteId: number) => void;
  readonly openMoveForNote: (noteId: number) => void;
  readonly openSlideshow: (noteId?: number) => void;
  readonly registerRowElement: (
    noteId: number,
    element: LockedHTMLElement | null,
  ) => void;
  readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
  readonly showThumbPreview: (noteId: number) => void;
  readonly toggleNote: (noteId: number) => void;
}

type RowHandlerActionImpl = Pick<
  RowHandlers,
  | "onActionsRef"
  | "onApplyTagFilter"
  | "onCopyNote"
  | "onDeleteNote"
  | "onEditNote"
  | "onInsertNoteAfter"
  | "onMoveNote"
  | "onOpenNote"
  | "onReorderNote"
>;

type RowHandlerInteractionImpl = Pick<
  RowHandlers,
  | "onRowBlur"
  | "onRowClick"
  | "onRowElement"
  | "onRowFocus"
  | "onRowKeyDown"
  | "onRowMouseDown"
  | "onRowMouseUp"
  | "onThumbElement"
  | "onThumbEnter"
  | "onThumbLeave"
  | "onToggleSelection"
>;

const isMenuTriggerTarget = function isMenuTriggerTarget(
    target: unknown,
  ): boolean {
    return (
      target instanceof Element &&
      Boolean(target.closest('[aria-haspopup="menu"]'))
    );
  },
  isRowSpaceToggleTarget = function isRowSpaceToggleTarget(
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ): boolean {
    if (
      event.target instanceof HTMLInputElement &&
      event.target.type === "checkbox"
    ) {
      return false;
    }
    if (
      event.target === event.currentTarget ||
      event.target instanceof HTMLAnchorElement
    ) {
      return true;
    }
    return isMenuTriggerTarget(event.target);
  },
  focusTableRow = function focusTableRow(
    options: RowHandlerOptions,
    note: DomainTypes.Note,
  ): void {
    Reflect.set(options.focusedRowIdRef, "current", note.id);
    Reflect.set(options.lastRowFocusNoteIdRef, "current", note.id);
    if (options.mouseFocusSuppressRef.current) {
      Reflect.set(options.mouseFocusSuppressRef, "current", false);
    } else {
      options.setActiveNoteId(note.id);
    }
  },
  isRowBlurFocusKept = function isRowBlurFocusKept(
    event: LockedReactFocusEvent<LockedHTMLElement>,
  ): boolean {
    const { relatedTarget } = event;

    if (!(relatedTarget instanceof Node)) {
      return false;
    }
    if (
      event.currentTarget.contains(domTypeGuards.requireNode(relatedTarget))
    ) {
      return true;
    }
    if (!(relatedTarget instanceof Element)) {
      return false;
    }
    return Boolean(relatedTarget.closest(".table-bulk-bar, #app-sidebar"));
  },
  blurTableRow = function blurTableRow(
    options: RowHandlerOptions,
    note: DomainTypes.Note,
    event: LockedReactFocusEvent<LockedHTMLElement>,
  ): void {
    if (isRowBlurFocusKept(event)) {
      return;
    }
    if (options.focusedRowIdRef.current === note.id) {
      Reflect.set(options.focusedRowIdRef, "current", undefined);
    }
    options.setActiveNoteId((current): number | undefined => {
      if (current === note.id) {
        return undefined;
      }
      return current;
    });
  },
  clickTableRow = function clickTableRow(
    options: RowHandlerOptions,
    note: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLElement>,
  ): void {
    if (
      event.target instanceof Element &&
      event.target.closest("a, button, input, select, textarea")
    ) {
      return;
    }
    options.openSlideshow(note.id);
  },
  handleTableRowKeyDown = function handleTableRowKeyDown(
    options: RowHandlerOptions,
    note: DomainTypes.Note,
    event: LockedReactKeyboardEvent<LockedHTMLElement>,
  ): void {
    if (event.key === " ") {
      if (isRowSpaceToggleTarget(event)) {
        event.preventDefault();
        options.toggleNote(note.id);
      }
      return;
    }
    if (event.target !== event.currentTarget || event.key !== "Enter") {
      return;
    }
    event.preventDefault();
    options.openSlideshow(note.id);
  },
  createActionsReferenceHandler = function createActionsReferenceHandler(
    actionsMenuMap: Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>,
  ): RowHandlers["onActionsRef"] {
    return function onActionsReference(noteId, instance): void {
      if (instance) {
        actionsMenuMap.set(noteId, instance);
      } else {
        actionsMenuMap.delete(noteId);
      }
    };
  },
  createCopyNoteHandler = function createCopyNoteHandler(
    options: RowHandlerOptions,
  ): RowHandlers["onCopyNote"] {
    return function onCopyNote(note): void {
      options.handleCopyNoteDetails(note);
    };
  },
  createDeleteNoteHandler = function createDeleteNoteHandler(
    options: RowHandlerOptions,
  ): RowHandlers["onDeleteNote"] {
    return function onDeleteNote(noteId): void {
      void options.handleDeleteNote(noteId);
    };
  },
  createRowFocusHandler = function createRowFocusHandler(
    options: RowHandlerOptions,
  ): RowHandlers["onRowFocus"] {
    return function onRowFocus(note): void {
      focusTableRow(options, note);
    };
  },
  createRowBlurHandler = function createRowBlurHandler(
    options: RowHandlerOptions,
  ): RowHandlers["onRowBlur"] {
    return function onRowBlur(note, event): void {
      blurTableRow(options, note, event);
    };
  },
  createRowClickHandler = function createRowClickHandler(
    options: RowHandlerOptions,
  ): RowHandlers["onRowClick"] {
    return function onRowClick(note, event): void {
      clickTableRow(options, note, event);
    };
  },
  createRowKeyDownHandler = function createRowKeyDownHandler(
    options: RowHandlerOptions,
  ): RowHandlers["onRowKeyDown"] {
    return function onRowKeyDown(note, event): void {
      handleTableRowKeyDown(options, note, event);
    };
  },
  createRowMouseHandler = function createRowMouseHandler(
    options: RowHandlerOptions,
    isDown: boolean,
  ): () => void {
    return function onRowMouse(): void {
      Reflect.set(options.mouseFocusSuppressRef, "current", isDown);
    };
  },
  createThumbElementHandler = function createThumbElementHandler(
    thumbPreviewElementMap: Readonly<Map<number, LockedHTMLElement>>,
  ): RowHandlers["onThumbElement"] {
    return function onThumbElement(noteId, element): void {
      if (element) {
        thumbPreviewElementMap.set(noteId, element);
      } else {
        thumbPreviewElementMap.delete(noteId);
      }
    };
  },
  createRowHandlerActionImpl = function createRowHandlerActionImpl(
    options: RowHandlerOptions,
    actionsMenuMap: Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>,
  ): RowHandlerActionImpl {
    return {
      onActionsRef: createActionsReferenceHandler(actionsMenuMap),
      onApplyTagFilter: options.applyTagFilter,
      onCopyNote: createCopyNoteHandler(options),
      onDeleteNote: createDeleteNoteHandler(options),
      onEditNote: options.openEditor,
      onInsertNoteAfter: options.openCreateNoteAfter,
      onMoveNote: options.openMoveForNote,
      onOpenNote: options.openSlideshow,
      onReorderNote: options.handleRowReorder,
    };
  },
  createRowHandlerInteractionImpl = function createRowHandlerInteractionImpl(
    options: RowHandlerOptions,
    thumbPreviewElementMap: Readonly<Map<number, LockedHTMLElement>>,
  ): RowHandlerInteractionImpl {
    return {
      onRowBlur: createRowBlurHandler(options),
      onRowClick: createRowClickHandler(options),
      onRowElement: options.registerRowElement,
      onRowFocus: createRowFocusHandler(options),
      onRowKeyDown: createRowKeyDownHandler(options),
      onRowMouseDown: createRowMouseHandler(options, true),
      onRowMouseUp: createRowMouseHandler(options, false),
      onThumbElement: createThumbElementHandler(thumbPreviewElementMap),
      onThumbEnter: options.showThumbPreview,
      onThumbLeave: options.hideThumbPreview,
      onToggleSelection: options.toggleNote,
    };
  },
  createRowHandlerImpl = function createRowHandlerImpl(
    options: RowHandlerOptions,
    actionsMenuMap: Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>,
    thumbPreviewElementMap: Readonly<Map<number, LockedHTMLElement>>,
  ): RowHandlers {
    return {
      ...createRowHandlerActionImpl(options, actionsMenuMap),
      ...createRowHandlerInteractionImpl(options, thumbPreviewElementMap),
    };
  },
  rowHandlersImplModule = {
    createRowHandlerImpl,
  };

export default rowHandlersImplModule;
