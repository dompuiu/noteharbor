import type TableCursorFocusTypes from "./use-table-cursor-focus-types";
import tableCursorFocusActions from "./use-table-cursor-focus-actions";

type FocusRequestOptions = TableCursorFocusTypes["FocusRequestOptions"];
type TableCursorFocusContext = TableCursorFocusTypes["TableCursorFocusContext"];

interface TableCursorFocusActions {
  readonly cancelPendingFocus: () => void;
  readonly clearRowCursor: () => void;
  readonly ensureRowVisible: (element: LockedHTMLElement) => void;
  readonly focusFirstRow: () => void;
  readonly focusLastRow: () => void;
  readonly focusRowByNoteId: (
    noteId: number | undefined,
    options?: FocusRequestOptions,
  ) => void;
  readonly handOffToFilters: (onBeforeFirst: (() => void) | undefined) => void;
  readonly markActiveNote: (noteId: number) => void;
  readonly pinRowToTop: (element: LockedHTMLElement) => void;
  readonly registerRowElement: (
    noteId: number,
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly requestFocus: (
    noteId: number | undefined,
    options?: FocusRequestOptions,
  ) => void;
}

const useTableCursorFocus = function useTableCursorFocus(
  context: Readonly<TableCursorFocusContext>,
): TableCursorFocusActions {
  return {
    ...tableCursorFocusActions.buildFocusCursorActions(context),
    ...tableCursorFocusActions.buildFocusCursorRowActions(context),
  };
};

export default useTableCursorFocus;
