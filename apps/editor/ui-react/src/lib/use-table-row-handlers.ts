import {
  type Dispatch,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
  type SetStateAction,
  useInsertionEffect,
  useRef,
} from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface UseTableRowHandlersOptions {
  applyTagFilter: (tagName: string, options?: { replace?: boolean }) => void;
  focusedRowIdRef: RefObject<number | undefined>;
  handleCopyNoteDetails: (note: DomainTypes.Note) => void;
  handleDeleteNote: (noteId: number) => Promise<boolean>;
  handleRowReorder: (noteId: number, direction: number) => void;
  hideThumbPreview: (noteId: number) => void;
  lastRowFocusNoteIdRef: RefObject<number | undefined>;
  mouseFocusSuppressRef: RefObject<boolean>;
  openCreateNoteAfter: (referenceNoteId: number) => void;
  openEditor: (noteId: number) => void;
  openMoveForNote: (noteId: number) => void;
  openSlideshow: (noteId?: number) => void;
  registerRowElement: (noteId: number, element: HTMLElement | null) => void;
  setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
  showThumbPreview: (noteId: number) => void;
  thumbPreviewElementMapRef: RefObject<Map<number, HTMLElement>>;
  toggleNote: (noteId: number) => void;
}

const isRowSpaceToggleTarget = function isRowSpaceToggleTarget(
    event: ReactKeyboardEvent<HTMLElement>,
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

    return (
      event.target instanceof Element &&
      Boolean(event.target.closest('[aria-haspopup="menu"]'))
    );
  },
  // The rows' event handlers and the one stable handlers object the memoized
  // Rows receive. Its members call through a ref so they always read the
  // Current render's state without changing identity.
  useTableRowHandlers = function useTableRowHandlers({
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
    const rowActionsMenuMapReference = useRef(
        new Map<number, TableViewTypes.ActionsMenuHandle>(),
      ),
      rowHandlerImplReference = useRef<TableViewTypes.RowHandlers | undefined>(
        undefined,
      ),
      handleRowFocus = function handleRowFocus(note: DomainTypes.Note) {
        focusedRowIdRef.current = note.id;
        lastRowFocusNoteIdRef.current = note.id;

        if (mouseFocusSuppressRef.current) {
          mouseFocusSuppressRef.current = false;
        } else {
          setActiveNoteId(note.id);
        }
      },
      handleRowBlur = function handleRowBlur(
        note: DomainTypes.Note,
        event: ReactFocusEvent<HTMLElement>,
      ) {
        // The selection bar belongs to the row's tab cycle, so moving focus into
        // It keeps the cursor (and the bar's exit target) alive.
        const toBulkBar =
            event.relatedTarget instanceof Element &&
            event.relatedTarget.closest(".table-bulk-bar"),
          // Opening the sidebar with "b" keeps the row cursor lit, so the page still
          // Shows where the keyboard was while the rail is open.
          toSidebar =
            event.relatedTarget instanceof Element &&
            Boolean(event.relatedTarget.closest("#app-sidebar"));

        if (
          toBulkBar ||
          toSidebar ||
          event.currentTarget.contains(event.relatedTarget)
        ) {
          return;
        }

        if (focusedRowIdRef.current === note.id) {
          focusedRowIdRef.current = undefined;
        }

        setActiveNoteId((current) => {
          if (current === note.id) {
            return;
          }
          return current;
        });
      },
      handleRowClick = function handleRowClick(
        note: DomainTypes.Note,
        event: ReactMouseEvent<HTMLElement>,
      ) {
        // Controls inside the row (the checkbox, drag handle, links and the
        // Actions button) handle their own activation. A click that reaches the
        // Row itself, or one of its plain cells, opens the note.
        if (
          event.target instanceof Element &&
          event.target.closest("a, button, input, select, textarea")
        ) {
          return;
        }

        openSlideshow(note.id);
      },
      // eslint-disable-next-line eslint/max-statements -- Early-return guard adds a statement.
      handleRowKeyDown = function handleRowKeyDown(
        note: DomainTypes.Note,
        event: ReactKeyboardEvent<HTMLElement>,
      ) {
        // Space toggles the row's selection, like the checkbox it shares a row
        // With. On the denomination link it would otherwise scroll the table, and
        // On the actions button it would open the menu. The checkbox already
        // Toggles itself, and other controls such as tag chips keep their own
        // Space activation.
        if (event.key === " ") {
          if (isRowSpaceToggleTarget(event)) {
            event.preventDefault();
            toggleNote(note.id);
          }
          return;
        }

        // Enter on a control inside the row (the denomination link, the actions
        // Button) activates that control. Only the row itself opens the
        // Slideshow here; a row checkbox is handled by the table's window
        // Handler.
        if (event.target !== event.currentTarget) {
          return;
        }

        if (event.key !== "Enter") {
          return;
        }

        event.preventDefault();
        openSlideshow(note.id);
      };

    {
      const rowHandlers: TableViewTypes.RowHandlers = {
        onActionsRef: (noteId, instance) =>
          rowHandlerImplReference.current?.onActionsRef(noteId, instance),
        onApplyTagFilter: (tagName, options) =>
          rowHandlerImplReference.current?.onApplyTagFilter(tagName, options),
        onCopyNote: (note) => rowHandlerImplReference.current?.onCopyNote(note),
        onDeleteNote: (noteId) =>
          rowHandlerImplReference.current?.onDeleteNote(noteId),
        onEditNote: (noteId) =>
          rowHandlerImplReference.current?.onEditNote(noteId),
        onInsertNoteAfter: (noteId) =>
          rowHandlerImplReference.current?.onInsertNoteAfter(noteId),
        onMoveNote: (noteId) =>
          rowHandlerImplReference.current?.onMoveNote(noteId),
        onOpenNote: (noteId) =>
          rowHandlerImplReference.current?.onOpenNote(noteId),
        onReorderNote: (noteId, direction) =>
          rowHandlerImplReference.current?.onReorderNote(noteId, direction),
        onRowBlur: (note, event) =>
          rowHandlerImplReference.current?.onRowBlur(note, event),
        onRowClick: (note, event) =>
          rowHandlerImplReference.current?.onRowClick(note, event),
        onRowElement: (noteId, element) =>
          rowHandlerImplReference.current?.onRowElement(noteId, element),
        onRowFocus: (note) => rowHandlerImplReference.current?.onRowFocus(note),
        onRowKeyDown: (note, event) =>
          rowHandlerImplReference.current?.onRowKeyDown(note, event),
        onRowMouseDown: () => rowHandlerImplReference.current?.onRowMouseDown(),
        onRowMouseUp: () => rowHandlerImplReference.current?.onRowMouseUp(),
        onThumbElement: (noteId, element) =>
          rowHandlerImplReference.current?.onThumbElement(noteId, element),
        onThumbEnter: (noteId) =>
          rowHandlerImplReference.current?.onThumbEnter(noteId),
        onThumbLeave: (noteId) =>
          rowHandlerImplReference.current?.onThumbLeave(noteId),
        onToggleSelection: (noteId) =>
          rowHandlerImplReference.current?.onToggleSelection(noteId),
      };
      // Callback refs attach during layout, before any parent layout effect runs,
      // So mirror the handlers during mutation to be ready for the first rows.
      useInsertionEffect(() => {
        rowHandlerImplReference.current = {
          onActionsRef(noteId, instance) {
            if (instance) {
              rowActionsMenuMapReference.current.set(noteId, instance);
            } else {
              rowActionsMenuMapReference.current.delete(noteId);
            }
          },
          onApplyTagFilter: applyTagFilter,
          onCopyNote(note) {
            handleCopyNoteDetails(note);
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
      });

      return { rowActionsMenuMapRef: rowActionsMenuMapReference, rowHandlers };
    }
  };

export default useTableRowHandlers;
