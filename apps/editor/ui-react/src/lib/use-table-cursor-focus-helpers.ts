import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import tableCursorHelpersModule from "./table-cursor-helpers";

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
interface RowActivationOptions {
  readonly after?: () => void;
  readonly pinToTop: boolean;
  readonly selector: string | undefined;
}
interface RowActivation extends RowActivationOptions {
  readonly element: LockedHTMLElement;
  readonly noteId: number;
}
interface QueuedRowFocus extends RowActivationOptions {
  readonly index: number;
  readonly noteId: number;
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
const {
    ensureRowVisibleInScroller,
    focusElement,
    pinRowToTopInScroller,
    resolveScrollAlign,
    revealElementInScroller,
  } = tableCursorHelpersModule,
  ensureRowVisible = function ensureRowVisible(
    context: Readonly<TableCursorFocusContext>,
    element: LockedHTMLElement,
  ): void {
    ensureRowVisibleInScroller(context.scrollReference.current, element);
  },
  pinRowToTop = function pinRowToTop(
    context: Readonly<TableCursorFocusContext>,
    element: LockedHTMLElement,
  ): void {
    pinRowToTopInScroller(context.scrollReference.current, element);
  },
  markActiveNote = function markActiveNote(
    context: Readonly<TableCursorFocusContext>,
    noteId: number,
  ): void {
    Reflect.set(context.lastActiveNoteIdReference, "current", noteId);
    context.setActiveNoteId(noteId);
  },
  // The keyboard cursor is focus memory plus paint: both must drop together.
  clearRowCursor = function clearRowCursor(
    context: Readonly<TableCursorFocusContext>,
  ): void {
    Reflect.set(context.focusedRowIdReference, "current", undefined);
    context.setActiveNoteId(undefined);
  },
  cancelPendingFocus = function cancelPendingFocus(
    context: Readonly<TableCursorFocusContext>,
  ): void {
    Reflect.set(context.pendingFocusReference, "current", undefined);
  },
  activateRow = function activateRow(
    context: Readonly<TableCursorFocusContext>,
    activation: RowActivation,
  ): void {
    focusElement(activation.element, activation.selector);
    Reflect.set(context.focusedRowIdReference, "current", activation.noteId);
    Reflect.set(
      context.lastActiveNoteIdReference,
      "current",
      activation.noteId,
    );
    context.setActiveNoteId(activation.noteId);
    revealElementInScroller(
      context.scrollReference.current,
      activation.element,
      activation.pinToTop,
    );
    activation.after?.();
  },
  queueFocus = function queueFocus(
    context: Readonly<TableCursorFocusContext>,
    request: QueuedRowFocus,
  ): void {
    Reflect.set(context.pendingFocusReference, "current", {
      after: request.after,
      noteId: request.noteId,
      pinToTop: request.pinToTop,
      selector: request.selector,
    });
    Reflect.set(context.lastActiveNoteIdReference, "current", request.noteId);
    context.setActiveNoteId(request.noteId);
    context.rowVirtualizer.scrollToIndex(request.index, {
      align: resolveScrollAlign(request.pinToTop),
    });
  },
  queueFocusByNoteId = function queueFocusByNoteId(
    context: Readonly<TableCursorFocusContext>,
    noteId: number,
    request: RowActivationOptions,
  ): void {
    const index = context.navigationRows.findIndex(
      (note) => note.id === noteId,
    );
    if (index === -1) {
      return;
    }
    queueFocus(context, { ...request, index, noteId });
  },
  reclaimFocusedRow = function reclaimFocusedRow(
    context: Readonly<TableCursorFocusContext>,
    noteId: number,
    element: LockedHTMLElement,
  ): void {
    if (
      context.focusedRowIdReference.current === noteId &&
      document.activeElement === document.body
    ) {
      // The active row was scrolled out of the virtualized window (unmounting
      // Drops focus to <body> with no blur event) and has now remounted:
      // Reclaim focus without scrolling, since the user put it here.
      element.focus({ preventScroll: true });
    }
  },
  requestFocus = function requestFocus(
    context: Readonly<TableCursorFocusContext>,
    noteId: number | undefined,
    { after, pinToTop = false, selector }: FocusRequestOptions = {},
  ): void {
    if (noteId === undefined) {
      return;
    }
    const element = context.rowElementMapReference.current.get(noteId);
    if (element) {
      activateRow(context, { after, element, noteId, pinToTop, selector });
      return;
    }
    queueFocusByNoteId(context, noteId, { after, pinToTop, selector });
  },
  focusRowByNoteId = function focusRowByNoteId(
    context: Readonly<TableCursorFocusContext>,
    noteId: number | undefined,
    options: FocusRequestOptions = {},
  ): void {
    requestFocus(context, noteId, options);
  },
  focusFirstRow = function focusFirstRow(
    context: Readonly<TableCursorFocusContext>,
  ): void {
    if (context.navigationRows.length > 0) {
      focusRowByNoteId(context, context.navigationRows[0].id);
    }
  },
  focusLastRow = function focusLastRow(
    context: Readonly<TableCursorFocusContext>,
  ): void {
    const lastRow = context.navigationRows.at(-1);
    if (lastRow) {
      focusRowByNoteId(context, lastRow.id);
    }
  },
  registerRowElement = function registerRowElement(
    context: Readonly<TableCursorFocusContext>,
    noteId: number,
    element: LockedHTMLElement | null | undefined,
  ): void {
    if (!element) {
      context.rowElementMapReference.current.delete(noteId);
      return;
    }
    context.rowElementMapReference.current.set(noteId, element);
    const pending = context.pendingFocusReference.current;
    if (pending?.noteId === noteId) {
      Reflect.set(context.pendingFocusReference, "current", undefined);
      activateRow(context, { ...pending, element });
      return;
    }
    reclaimFocusedRow(context, noteId, element);
  },
  handOffToFilters = function handOffToFilters(
    context: Readonly<TableCursorFocusContext>,
    onBeforeFirst: (() => void) | undefined,
  ): void {
    clearRowCursor(context);
    onBeforeFirst?.();
  },
  tableCursorFocusHelpers = {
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
  };

export default tableCursorFocusHelpers;
