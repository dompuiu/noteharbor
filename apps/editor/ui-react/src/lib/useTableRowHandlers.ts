import { useMemo, useRef, useState } from "react";
import type {
  Dispatch,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  RefObject,
  SetStateAction,
} from "react";
import type { ActionsMenuHandle, RowHandlers } from "../components/NotesTableView";
import type { Note } from "../types/domain";

interface UseTableRowHandlersOptions {
  applyTagFilter: (
    tagName: string,
    options?: { replace?: boolean },
  ) => void;
  focusedRowIdRef: RefObject<number | null>;
  handleCopyNoteDetails: (note: Note) => void;
  handleDeleteNote: (noteId: number) => Promise<boolean>;
  handleRowReorder: (noteId: number, direction: number) => void;
  hideThumbPreview: (noteId: number) => void;
  lastRowFocusNoteIdRef: RefObject<number | null>;
  mouseFocusSuppressRef: RefObject<boolean>;
  openCreateNoteAfter: (referenceNoteId: number) => void;
  openEditor: (noteId: number) => void;
  openMoveForNote: (noteId: number) => void;
  openSlideshow: (noteId?: number | null) => void;
  registerRowElement: (
    noteId: number,
    element: HTMLElement | null,
  ) => void;
  setActiveNoteId: Dispatch<SetStateAction<number | null>>;
  showThumbPreview: (noteId: number) => void;
  thumbPreviewElementMapRef: RefObject<Map<number, HTMLElement>>;
  toggleNote: (noteId: number) => void;
}

// The rows' event handlers and the one stable handlers object the memoized
// rows receive. Its members call through a ref so they always read the
// current render's state without changing identity.
export function useTableRowHandlers({
  applyTagFilter,
  focusedRowIdRef,
  handleCopyNoteDetails,
  handleDeleteNote,
  handleRowReorder,
  hideThumbPreview,
  lastRowFocusNoteIdRef,
  mouseFocusSuppressRef,
  openCreateNoteAfter,
  openEditor,
  openMoveForNote,
  openSlideshow,
  registerRowElement,
  setActiveNoteId,
  showThumbPreview,
  thumbPreviewElementMapRef,
  toggleNote,
}: UseTableRowHandlersOptions) {
  const rowActionsMenuMapRef = useRef(new Map<number, ActionsMenuHandle>());
  const rowHandlerImplRef = useRef<RowHandlers | null>(null);

  function handleRowFocus(note: Note) {
    focusedRowIdRef.current = note.id;
    lastRowFocusNoteIdRef.current = note.id;

    if (mouseFocusSuppressRef.current) {
      mouseFocusSuppressRef.current = false;
    } else {
      setActiveNoteId(note.id);
    }
  }

  function handleRowBlur(note: Note, event: ReactFocusEvent<HTMLElement>) {
    // The selection bar belongs to the row's tab cycle, so moving focus into
    // it keeps the cursor (and the bar's exit target) alive.
    const toBulkBar =
      event.relatedTarget instanceof Element &&
      event.relatedTarget.closest(".table-bulk-bar");
    // Opening the sidebar with "b" keeps the row cursor lit, so the page still
    // shows where the keyboard was while the rail is open.
    const toSidebar =
      event.relatedTarget instanceof Element &&
      Boolean(event.relatedTarget.closest("#app-sidebar"));

    if (
      !toBulkBar &&
      !toSidebar &&
      !event.currentTarget.contains(event.relatedTarget)
    ) {
      focusedRowIdRef.current =
        focusedRowIdRef.current === note.id ? null : focusedRowIdRef.current;
      setActiveNoteId((current) =>
        current === note.id ? null : current,
      );
    }
  }

  function handleRowClick(note: Note, event: ReactMouseEvent<HTMLElement>) {
    // Controls inside the row (the checkbox, drag handle, links and the
    // actions button) handle their own activation. A click that reaches the
    // row itself, or one of its plain cells, opens the note.
    if (
      event.target instanceof Element &&
      event.target.closest("a, button, input, select, textarea")
    ) {
      return;
    }

    openSlideshow(note.id);
  }

  function handleRowKeyDown(
    note: Note,
    event: ReactKeyboardEvent<HTMLElement>,
  ) {
    // Space toggles the row's selection, like the checkbox it shares a row
    // with. On the denomination link it would otherwise scroll the table, and
    // on the actions button it would open the menu. The checkbox already
    // toggles itself, and other controls such as tag chips keep their own
    // Space activation.
    if (event.key === " ") {
      if (
        event.target instanceof HTMLInputElement &&
        event.target.type === "checkbox"
      ) {
        return;
      }

      const isRow = event.target === event.currentTarget;
      const isSourceLink = event.target instanceof HTMLAnchorElement;
      const isActionsButton =
        event.target instanceof Element &&
        event.target.closest('[aria-haspopup="menu"]');

      if (!isRow && !isSourceLink && !isActionsButton) {
        return;
      }

      event.preventDefault();
      toggleNote(note.id);
      return;
    }

    // Enter on a control inside the row (the denomination link, the actions
    // button) activates that control. Only the row itself opens the
    // slideshow here; a row checkbox is handled by the table's window
    // handler.
    if (event.target !== event.currentTarget) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      openSlideshow(note.id);
    }
  }

  const rowHandlers = useMemo(() => {
    const invoke =
      (name: keyof RowHandlers) =>
      (...args: unknown[]) => {
        const handler = rowHandlerImplRef.current?.[name] as
          | ((...params: unknown[]) => void)
          | undefined;

        handler?.(...args);
      };

    // Drag-and-drop feedback is added by TableRows.jsx, which owns it.
    return {
      onActionsRef: invoke("onActionsRef"),
      onApplyTagFilter: invoke("onApplyTagFilter"),
      onCopyNote: invoke("onCopyNote"),
      onDeleteNote: invoke("onDeleteNote"),
      onEditNote: invoke("onEditNote"),
      onInsertNoteAfter: invoke("onInsertNoteAfter"),
      onMoveNote: invoke("onMoveNote"),
      onOpenNote: invoke("onOpenNote"),
      onReorderNote: invoke("onReorderNote"),
      onRowBlur: invoke("onRowBlur"),
      onRowClick: invoke("onRowClick"),
      onRowElement: invoke("onRowElement"),
      onRowFocus: invoke("onRowFocus"),
      onRowKeyDown: invoke("onRowKeyDown"),
      onRowMouseDown: invoke("onRowMouseDown"),
      onRowMouseUp: invoke("onRowMouseUp"),
      onThumbElement: invoke("onThumbElement"),
      onThumbEnter: invoke("onThumbEnter"),
      onThumbLeave: invoke("onThumbLeave"),
      onToggleSelection: invoke("onToggleSelection"),
    };
  }, []);

  rowHandlerImplRef.current = {
    onActionsRef(noteId, instance) {
      if (instance) {
        rowActionsMenuMapRef.current.set(noteId, instance);
      } else {
        rowActionsMenuMapRef.current.delete(noteId);
      }
    },
    onApplyTagFilter: applyTagFilter,
    onCopyNote(note) {
      void handleCopyNoteDetails(note);
    },
    onDeleteNote(noteId) {
      void handleDeleteNote(noteId);
    },
    onEditNote: openEditor,
    onInsertNoteAfter: openCreateNoteAfter,
    onMoveNote: openMoveForNote,
    onOpenNote: openSlideshow,
    onReorderNote: handleRowReorder,
    onRowBlur: handleRowBlur,
    onRowClick: handleRowClick,
    onRowElement: registerRowElement,
    onRowFocus: handleRowFocus,
    onRowKeyDown: handleRowKeyDown,
    onRowMouseDown() {
      mouseFocusSuppressRef.current = true;
    },
    onRowMouseUp() {
      mouseFocusSuppressRef.current = false;
    },
    onThumbElement(noteId, element) {
      if (element) {
        thumbPreviewElementMapRef.current.set(noteId, element);
      } else {
        thumbPreviewElementMapRef.current.delete(noteId);
      }
    },
    onThumbEnter: showThumbPreview,
    onThumbLeave: hideThumbPreview,
    onToggleSelection: toggleNote,
  };

  return { rowActionsMenuMapRef, rowHandlers };
}
