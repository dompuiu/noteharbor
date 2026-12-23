import type AllNotesTableTypes from "./all-notes-table.types";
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
  handleAllNotesEscapeKey = function handleAllNotesEscapeKey({
    cursor,
    event,
    hasActiveFilters,
    onClearFilters,
    tableFocusAnchorRef,
  }: HandleAllNotesEscapeKeyOptions): void {
    if (cursor.activeNoteId !== undefined) {
      event.preventDefault();
      cursor.clearRowCursor();
      tableFocusAnchorRef.current?.focus({ preventScroll: true });
      return;
    }

    if (!hasActiveFilters) {
      return;
    }

    event.preventDefault();
    onClearFilters();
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

    if (move.edge === "start") {
      cursor.focusFirstRow();
      return;
    }

    cursor.focusLastRow();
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

    if (
      (event.key === "ArrowLeft" || event.key === "h") &&
      columnPan.panColumnsBy(-COLUMN_SCROLL_STEP)
    ) {
      event.preventDefault();
    }
  },
  handleAllNotesNavigationKey = function handleAllNotesNavigationKey({
    columnPan,
    cursor,
    event,
    filterBarRef,
    hasActiveFilters,
    onClearFilters,
    tableFocusAnchorRef,
  }: HandleAllNotesNavigationKeyOptions): void {
    if (event.key === "Escape") {
      handleAllNotesEscapeKey({
        cursor,
        event,
        hasActiveFilters,
        onClearFilters,
        tableFocusAnchorRef,
      });
      return;
    }

    if (doesHandleAllNotesListboxMove(event, cursor, filterBarRef)) {
      return;
    }

    handleAllNotesPanKey(event, columnPan);
  },
  allNotesTableKeyboardNavigationModule = {
    handleAllNotesNavigationKey,
  };

export default allNotesTableKeyboardNavigationModule;
