import type AllNotesTableTypes from "./all-notes-table.types";
import editableElementModule from "../lib/editable-element";
import resolveListboxMove from "../lib/listbox-move";
import tableColumnPanModule from "../lib/table-column-pan";

type FilterBarHandle = AllNotesTableTypes["FilterBarHandle"];
type TableCursor = AllNotesTableTypes["TableCursor"];
type TableColumnPan = AllNotesTableTypes["TableColumnPan"];

interface HandleAllNotesEscapeKeyOptions {
  readonly cursor: TableCursor;
  readonly event: LockedDOMKeyboardEvent;
  readonly hasActiveFilters: boolean;
  readonly onClearFilters: () => void;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
}

interface HandleAllNotesNavigationKeyOptions {
  readonly columnPan: TableColumnPan;
  readonly cursor: TableCursor;
  readonly event: LockedDOMKeyboardEvent;
  readonly filterBarRef: LockedReferenceObject<FilterBarHandle | null>;
  readonly hasActiveFilters: boolean;
  readonly onClearFilters: () => void;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
}

const { COLUMN_SCROLL_STEP } = tableColumnPanModule,
  { MODAL_SURFACE_SELECTOR, TABLE_RAIL_SELECTOR } = editableElementModule,
  isFocusedChromeTarget = function isFocusedChromeTarget(
    target: LockedEventTarget | null,
    tableFocusAnchorReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): target is HTMLElement {
    return (
      target instanceof HTMLElement &&
      target !== document.body &&
      target !== document.documentElement &&
      target === document.activeElement &&
      target !== tableFocusAnchorReference.current &&
      target.closest("tr.table-row-link") === null &&
      target.closest(MODAL_SURFACE_SELECTOR) === null &&
      target.closest(".select-dropdown") === null &&
      target.closest(".scrape-conflict-overlay") === null &&
      (target.closest(TABLE_RAIL_SELECTOR) !== null ||
        target.closest(".table-shell") === null)
    );
  },
  doesHandleFocusedChromeEscape = function doesHandleFocusedChromeEscape({
    cursor,
    event,
    hasActiveFilters,
    onClearFilters,
    tableFocusAnchorRef,
  }: HandleAllNotesEscapeKeyOptions): boolean {
    const { target } = event;
    if (!isFocusedChromeTarget(target, tableFocusAnchorRef)) {
      return false;
    }
    event.preventDefault();
    if (hasActiveFilters) {
      onClearFilters();
      return true;
    }
    target.blur();
    cursor.clearRowCursor();
    return true;
  },
  handleFilterEscape = function handleFilterEscape(
    event: LockedDOMKeyboardEvent,
    hasActiveFilters: boolean,
    onClearFilters: () => void,
  ): void {
    if (!hasActiveFilters) {
      return;
    }
    event.preventDefault();
    onClearFilters();
  },
  clearAllNotesCursorFocus = function clearAllNotesCursorFocus(
    cursor: TableCursor,
    event: LockedDOMKeyboardEvent,
    tableFocusAnchorReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    if (cursor.activeNoteId === undefined) {
      return;
    }
    event.preventDefault();
    cursor.clearRowCursor();
    tableFocusAnchorReference.current?.focus({ preventScroll: true });
  },
  handleAllNotesEscapeKey = function handleAllNotesEscapeKey(
    options: HandleAllNotesEscapeKeyOptions,
  ): void {
    if (doesHandleFocusedChromeEscape(options)) {
      return;
    }
    const {
      cursor,
      event,
      hasActiveFilters,
      onClearFilters,
      tableFocusAnchorRef,
    } = options;
    if (cursor.activeNoteId !== undefined) {
      clearAllNotesCursorFocus(cursor, event, tableFocusAnchorRef);
      return;
    }
    handleFilterEscape(event, hasActiveFilters, onClearFilters);
  },
  focusAllNotesEdgeRow = function focusAllNotesEdgeRow(
    cursor: TableCursor,
    edge: "end" | "start",
  ): void {
    if (edge === "start") {
      cursor.focusFirstRow();
      return;
    }
    cursor.focusLastRow();
  },
  applyAllNotesListboxMove = function applyAllNotesListboxMove(
    move: NonNullable<ReturnType<typeof resolveListboxMove>>,
    cursor: TableCursor,
    filterBarReference: LockedReferenceObject<FilterBarHandle | null>,
  ): void {
    if (move.type === "step") {
      cursor.moveRowFocus(move.delta, {
        onBeforeFirst: () => filterBarReference.current?.focus(),
      });
      return;
    }

    if (move.type === "page") {
      cursor.pageRows(move.delta);
      return;
    }

    focusAllNotesEdgeRow(cursor, move.edge);
  },
  doesHandleAllNotesListboxMove = function doesHandleAllNotesListboxMove(
    event: LockedDOMKeyboardEvent,
    cursor: TableCursor,
    filterBarReference: LockedReferenceObject<FilterBarHandle | null>,
  ): boolean {
    const move = resolveListboxMove(event, {
      page: true,
      shiftSteps: false,
    });

    if (!move) {
      return false;
    }

    event.preventDefault();
    applyAllNotesListboxMove(move, cursor, filterBarReference);
    return true;
  },
  hasAllNotesModifierState = function hasAllNotesModifierState(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      event.getModifierState("Shift") ||
      event.getModifierState("Meta") ||
      event.getModifierState("Control") ||
      event.getModifierState("Alt")
    );
  },
  handleAllNotesLeftPanKey = function handleAllNotesLeftPanKey(
    event: LockedDOMKeyboardEvent,
    columnPan: TableColumnPan,
  ): void {
    if (
      (event.key === "ArrowLeft" || event.key === "h") &&
      columnPan.panColumnsBy(-COLUMN_SCROLL_STEP)
    ) {
      event.preventDefault();
    }
  },
  handleAllNotesPanKey = function handleAllNotesPanKey(
    event: LockedDOMKeyboardEvent,
    columnPan: TableColumnPan,
  ): void {
    if (hasAllNotesModifierState(event)) {
      return;
    }

    if (event.key === "ArrowRight" || event.key === "l") {
      if (columnPan.panColumnsBy(COLUMN_SCROLL_STEP)) {
        event.preventDefault();
      }
      return;
    }

    handleAllNotesLeftPanKey(event, columnPan);
  },
  handleAllNotesNavigationKey = function handleAllNotesNavigationKey(
    options: HandleAllNotesNavigationKeyOptions,
  ): void {
    if (options.event.key === "Escape") {
      handleAllNotesEscapeKey(options);
      return;
    }

    if (
      doesHandleAllNotesListboxMove(
        options.event,
        options.cursor,
        options.filterBarRef,
      )
    ) {
      return;
    }

    handleAllNotesPanKey(options.event, options.columnPan);
  },
  allNotesTableKeyboardNavigationModule = {
    handleAllNotesNavigationKey,
  };

export default allNotesTableKeyboardNavigationModule;
