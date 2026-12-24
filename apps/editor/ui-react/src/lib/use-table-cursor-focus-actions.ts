import type TableCursorFocusTypes from "./use-table-cursor-focus-types";
import tableCursorFocusHelpers from "./use-table-cursor-focus-helpers";

type TableCursorFocusContext = Parameters<
  typeof tableCursorFocusHelpers.ensureRowVisible
>[0];
type FocusRequestOptions = TableCursorFocusTypes["FocusRequestOptions"];

interface FocusCursorActions {
  readonly cancelPendingFocus: () => void;
  readonly clearRowCursor: () => void;
  readonly ensureRowVisible: (element: LockedHTMLElement) => void;
  readonly focusFirstRow: () => void;
  readonly focusLastRow: () => void;
  readonly focusRowByNoteId: (
    noteId: number | undefined,
    options?: FocusRequestOptions,
  ) => void;
}
interface FocusCursorRowActions {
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

const {
    cancelPendingFocus,
    clearRowCursor,
    ensureRowVisible,
    focusFirstRow,
    focusLastRow,
    focusRowByNoteId,
    handOffToFilters,
    markActiveNote,
    pinRowToTop,
    registerRowElement,
    requestFocus,
  } = tableCursorFocusHelpers,
  tableCursorFocusActions = {
    buildFocusCursorActions: function buildFocusCursorActions(
      context: Readonly<TableCursorFocusContext>,
    ): FocusCursorActions {
      return {
        ...tableCursorFocusActions.buildFocusCursorBasicActions(context),
        ...tableCursorFocusActions.buildFocusCursorMoveActions(context),
      };
    },
    buildFocusCursorBasicActions: function buildFocusCursorBasicActions(
      context: Readonly<TableCursorFocusContext>,
    ): Pick<
      FocusCursorActions,
      "cancelPendingFocus" | "clearRowCursor" | "ensureRowVisible"
    > {
      return {
        cancelPendingFocus: (): void => {
          cancelPendingFocus(context);
        },
        clearRowCursor: (): void => {
          clearRowCursor(context);
        },
        ensureRowVisible: (element): void => {
          ensureRowVisible(context, element);
        },
      };
    },
    buildFocusCursorMoveActions: function buildFocusCursorMoveActions(
      context: Readonly<TableCursorFocusContext>,
    ): Pick<
      FocusCursorActions,
      "focusFirstRow" | "focusLastRow" | "focusRowByNoteId"
    > {
      return {
        focusFirstRow: (): void => {
          focusFirstRow(context);
        },
        focusLastRow: (): void => {
          focusLastRow(context);
        },
        focusRowByNoteId: (noteId, options): void => {
          focusRowByNoteId(context, noteId, options);
        },
      };
    },
    buildFocusCursorRowActions: function buildFocusCursorRowActions(
      context: Readonly<TableCursorFocusContext>,
    ): FocusCursorRowActions {
      return {
        ...tableCursorFocusActions.buildFocusCursorRowBasicActions(context),
        ...tableCursorFocusActions.buildFocusCursorRowElementActions(context),
      };
    },
    buildFocusCursorRowBasicActions: function buildFocusCursorRowBasicActions(
      context: Readonly<TableCursorFocusContext>,
    ): Pick<
      FocusCursorRowActions,
      "handOffToFilters" | "markActiveNote" | "pinRowToTop"
    > {
      return {
        handOffToFilters: (onBeforeFirst): void => {
          handOffToFilters(context, onBeforeFirst);
        },
        markActiveNote: (noteId): void => {
          markActiveNote(context, noteId);
        },
        pinRowToTop: (element): void => {
          pinRowToTop(context, element);
        },
      };
    },
    buildFocusCursorRowElementActions:
      function buildFocusCursorRowElementActions(
        context: Readonly<TableCursorFocusContext>,
      ): Pick<FocusCursorRowActions, "registerRowElement" | "requestFocus"> {
        return {
          registerRowElement: (noteId, element): void => {
            registerRowElement(context, noteId, element);
          },
          requestFocus: (noteId, options): void => {
            requestFocus(context, noteId, options);
          },
        };
      },
  };

export default tableCursorFocusActions;
