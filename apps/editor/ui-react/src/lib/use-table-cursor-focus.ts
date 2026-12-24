import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import tableCursorFocusActions from "./use-table-cursor-focus-actions";

interface FocusRequestOptions {
  readonly after?: () => void;
  readonly pinToTop?: boolean;
  readonly selector?: string;
}

interface PendingFocus {
  readonly after?: () => void;
  readonly noteId: number;
  readonly pinToTop: boolean;
  readonly selector: string | undefined;
}

interface TableCursorFocusContext {
  readonly focusedRowIdReference: LockedReferenceObject<number | undefined>;
  readonly lastActiveNoteIdReference: LockedReferenceObject<number | undefined>;
  readonly navigationRows: readonly DomainTypes.Note[];
  readonly pendingFocusReference: LockedReferenceObject<
    PendingFocus | undefined
  >;
  readonly rowElementMapReference: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly rowVirtualizer: {
    readonly scrollToIndex: (
      index: number,
      options?: Readonly<{ readonly align: "start" | "auto" }>,
    ) => void;
  };
  readonly scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
}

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
