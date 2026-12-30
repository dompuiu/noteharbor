/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Row handlers compose the action table around the locked cursor and references. */
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface TableRowHandlerOptions {
  readonly applyTagFilter: TableViewTypes.RowHandlers["onApplyTagFilter"];
  readonly copyNote: (note: DomainTypes.Note) => void;
  readonly cursor: TableViewTypes.TableCursor;
  readonly deleteNote:
    | ((noteId: number) => Promise<boolean>)
    | ((noteId: number) => void);
  readonly editNote: (noteId: number) => void;
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly hideThumbPreview: TableViewTypes.RowHandlers["onThumbLeave"];
  readonly insertNoteAfter: (noteId: number) => void;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly mouseFocusSuppressRef: LockedReferenceObject<boolean>;
  readonly moveNote: (noteId: number) => void;
  readonly openNote: (noteId: number) => void;
  readonly reorderNote: (noteId: number, direction: number) => void;
  readonly showThumbPreview: TableViewTypes.RowHandlers["onThumbEnter"];
  readonly thumbPreviewElementMapRef?: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly toggleNote: (noteId: number) => void;
}

interface TableRowHandlersResult {
  readonly rowActionsMenuMapRef: LockedReferenceObject<
    Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>
  >;
  readonly rowHandlers: TableViewTypes.RowHandlers;
}

const isMenuTrigger = function isMenuTrigger(target: unknown): boolean {
    return (
      target instanceof Element &&
      target.closest('[aria-haspopup="menu"]') !== null
    );
  },
  isRowSpaceToggleTarget = function isRowSpaceToggleTarget(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    if (
      event.target instanceof HTMLInputElement &&
      event.target.type === "checkbox"
    ) {
      return false;
    }
    return (
      event.target === event.currentTarget ||
      event.target instanceof HTMLAnchorElement ||
      isMenuTrigger(event.target)
    );
  },
  isInteractiveClickTarget = function isInteractiveClickTarget(
    target: LockedEventTarget | null | undefined,
  ): boolean {
    return (
      target instanceof Element &&
      target.closest("a, button, input, select, textarea") !== null
    );
  },
  isRowBlurKept = function isRowBlurKept(event: LockedDOMFocusEvent): boolean {
    const { currentTarget, relatedTarget } = event;
    if (!(relatedTarget instanceof Node)) {
      return false;
    }
    if (currentTarget.contains(relatedTarget)) {
      return true;
    }
    return (
      relatedTarget instanceof Element &&
      relatedTarget.closest(".table-bulk-bar, #app-sidebar") !== null
    );
  },
  useTableRowHandlers = function useTableRowHandlers(
    options: Readonly<TableRowHandlerOptions>,
  ): TableRowHandlersResult {
    const rowActionsMenuMap = new Map<
        number,
        TableViewTypes.ActionsMenuHandle
      >(),
      rowActionsMenuMapReference: LockedReferenceObject<
        Readonly<Map<number, TableViewTypes.ActionsMenuHandle>>
      > = { current: rowActionsMenuMap },
      focusRow = function focusRow(note: DomainTypes.Note): void {
        Reflect.set(options.focusedRowIdRef, "current", note.id);
        Reflect.set(options.lastRowFocusNoteIdRef, "current", note.id);
        if (options.mouseFocusSuppressRef.current) {
          Reflect.set(options.mouseFocusSuppressRef, "current", false);
          return;
        }
        options.cursor.setActiveNoteId(note.id);
      },
      rowHandlers: TableViewTypes.RowHandlers = {
        onActionsRef: (noteId, instance): void => {
          if (instance) {
            rowActionsMenuMap.set(noteId, instance);
          } else {
            rowActionsMenuMap.delete(noteId);
          }
        },
        onApplyTagFilter: options.applyTagFilter,
        onCopyNote: function onCopyNote(note): void {
          options.copyNote(note);
        },
        onDeleteNote: function onDeleteNote(noteId): void {
          void options.deleteNote(noteId);
        },
        onEditNote: function onEditNote(noteId): void {
          options.editNote(noteId);
        },
        onInsertNoteAfter: function onInsertNoteAfter(noteId): void {
          options.insertNoteAfter(noteId);
        },
        onMoveNote: function onMoveNote(noteId): void {
          options.moveNote(noteId);
        },
        onOpenNote: function onOpenNote(noteId): void {
          options.openNote(noteId);
        },
        onReorderNote: function onReorderNote(noteId, direction): void {
          options.reorderNote(noteId, direction);
        },
        onRowBlur: function onRowBlur(note, event): void {
          if (isRowBlurKept(event)) {
            return;
          }
          if (options.focusedRowIdRef.current === note.id) {
            Reflect.set(options.focusedRowIdRef, "current", undefined);
          }
          options.cursor.setActiveNoteId((current): number | undefined => {
            if (current === note.id) {
              return undefined;
            }
            return current;
          });
        },
        onRowClick: function onRowClick(note, event): void {
          if (isInteractiveClickTarget(event.target)) {
            return;
          }
          options.openNote(note.id);
        },
        onRowElement: function onRowElement(noteId, element): void {
          options.cursor.registerRowElement(noteId, element);
        },
        onRowElementRelease: function onRowElementRelease(
          noteId,
          element,
        ): void {
          if (options.cursor.rowElementMapRef.current.get(noteId) === element) {
            options.cursor.registerRowElement(noteId);
          }
        },
        onRowFocus: function onRowFocus(note): void {
          focusRow(note);
        },
        onRowKeyDown: function onRowKeyDown(note, event): void {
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
          options.openNote(note.id);
        },
        onRowMouseDown: (): void => {
          Reflect.set(options.mouseFocusSuppressRef, "current", true);
        },
        onRowMouseUp: (): void => {
          Reflect.set(options.mouseFocusSuppressRef, "current", false);
        },
        onThumbElement: (noteId, element): void => {
          const thumbElements = options.thumbPreviewElementMapRef?.current;
          if (!thumbElements) {
            return;
          }
          if (element) {
            thumbElements.set(noteId, element);
          } else {
            thumbElements.delete(noteId);
          }
        },
        onThumbElementRelease: (noteId, element): void => {
          const thumbElements = options.thumbPreviewElementMapRef?.current;
          if (thumbElements?.get(noteId) === element) {
            thumbElements.delete(noteId);
          }
        },
        onThumbEnter: options.showThumbPreview,
        onThumbLeave: options.hideThumbPreview,
        onToggleSelection: options.toggleNote,
      };
    return { rowActionsMenuMapRef: rowActionsMenuMapReference, rowHandlers };
  };

export default useTableRowHandlers;
