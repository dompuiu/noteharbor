import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useInsertionEffect,
  useRef,
} from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import domTypeGuards from "./dom-guards";

interface UseTableRowHandlersOptions {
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
  readonly thumbPreviewElementMapRef: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly toggleNote: (noteId: number) => void;
}

const isRowSpaceToggleTarget = function isRowSpaceToggleTarget(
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
  }: UseTableRowHandlersOptions): {
    rowActionsMenuMapRef: RefObject<
      Map<number, TableViewTypes.ActionsMenuHandle>
    >;
    rowHandlers: TableViewTypes.RowHandlers;
  } {
    const rowActionsMenuMapReference = useRef(
        new Map<number, TableViewTypes.ActionsMenuHandle>(),
      ),
      rowHandlerImplReference = useRef<TableViewTypes.RowHandlers | undefined>(
        undefined,
      ),
      handleRowFocus = function handleRowFocus(note: DomainTypes.Note): void {
        Reflect.set(focusedRowIdRef, "current", note.id);
        Reflect.set(lastRowFocusNoteIdRef, "current", note.id);

        if (mouseFocusSuppressRef.current) {
          Reflect.set(mouseFocusSuppressRef, "current", false);
        } else {
          setActiveNoteId(note.id);
        }
      },
      handleRowBlur = function handleRowBlur(
        note: DomainTypes.Note,
        event: LockedReactFocusEvent<LockedHTMLElement>,
      ): void {
        // The selection bar belongs to the row's tab cycle, so moving focus into
        // It keeps the cursor (and the bar's exit target) alive.
        const toBulkBar =
            event.relatedTarget instanceof Element &&
            Boolean(event.relatedTarget.closest(".table-bulk-bar")),
          // Opening the sidebar with "b" keeps the row cursor lit, so the page still
          // Shows where the keyboard was while the rail is open.
          toSidebar =
            event.relatedTarget instanceof Element &&
            Boolean(event.relatedTarget.closest("#app-sidebar"));

        if (
          toBulkBar ||
          toSidebar ||
          (event.relatedTarget instanceof Node &&
            event.currentTarget.contains(
              domTypeGuards.requireNode(event.relatedTarget),
            ))
        ) {
          return;
        }

        if (focusedRowIdRef.current === note.id) {
          Reflect.set(focusedRowIdRef, "current", undefined);
        }

        setActiveNoteId((current): number | undefined => {
          if (current === note.id) {
            return undefined;
          }
          return current;
        });
      },
      handleRowClick = function handleRowClick(
        note: DomainTypes.Note,
        event: LockedReactMouseEvent<LockedHTMLElement>,
      ): void {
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
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ): void {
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
        if (event.target !== event.currentTarget || event.key !== "Enter") {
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
          onActionsRef(noteId, instance): void {
            if (instance) {
              rowActionsMenuMapReference.current.set(noteId, instance);
            } else {
              rowActionsMenuMapReference.current.delete(noteId);
            }
          },
          onApplyTagFilter: applyTagFilter,
          onCopyNote(note): void {
            handleCopyNoteDetails(note);
          },
          onDeleteNote(noteId): void {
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
          onRowMouseDown(): void {
            Reflect.set(mouseFocusSuppressRef, "current", true);
          },
          onRowMouseUp(): void {
            Reflect.set(mouseFocusSuppressRef, "current", false);
          },
          onThumbElement(noteId, element): void {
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
