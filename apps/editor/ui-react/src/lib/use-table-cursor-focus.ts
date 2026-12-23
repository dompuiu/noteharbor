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

const {
    ensureRowVisibleInScroller,
    focusElement,
    pinRowToTopInScroller,
    resolveScrollAlign,
    revealElementInScroller,
  } = tableCursorHelpersModule,
  useTableCursorFocus = function useTableCursorFocus(
    context: TableCursorFocusContext,
  ): TableCursorFocusActions {
    const {
        focusedRowIdReference,
        lastActiveNoteIdReference,
        navigationRows,
        pendingFocusReference,
        rowElementMapReference,
        rowVirtualizer,
        scrollReference,
        setActiveNoteId,
      } = context,
      ensureRowVisible = function ensureRowVisible(
        element: LockedHTMLElement,
      ): void {
        ensureRowVisibleInScroller(scrollReference.current, element);
      },
      pinRowToTop = function pinRowToTop(element: LockedHTMLElement): void {
        pinRowToTopInScroller(scrollReference.current, element);
      },
      markActiveNote = function markActiveNote(noteId: number): void {
        Reflect.set(lastActiveNoteIdReference, "current", noteId);
        setActiveNoteId(noteId);
      },
      clearRowCursor = function clearRowCursor(): void {
        // The keyboard cursor is focus memory plus paint: both must drop together.
        Reflect.set(focusedRowIdReference, "current", undefined);
        setActiveNoteId(undefined);
      },
      cancelPendingFocus = function cancelPendingFocus(): void {
        Reflect.set(pendingFocusReference, "current", undefined);
      },
      activateRow = function activateRow(
        noteId: number,
        element: LockedHTMLElement,
        options: RowActivationOptions,
      ): void {
        focusElement(element, options.selector);
        Reflect.set(focusedRowIdReference, "current", noteId);
        Reflect.set(lastActiveNoteIdReference, "current", noteId);
        setActiveNoteId(noteId);
        revealElementInScroller(
          scrollReference.current,
          element,
          options.pinToTop,
        );
        options.after?.();
      },
      queueFocus = function queueFocus(
        noteId: number,
        index: number,
        request: RowActivationOptions,
      ): void {
        Reflect.set(pendingFocusReference, "current", {
          after: request.after,
          noteId,
          pinToTop: request.pinToTop,
          selector: request.selector,
        });
        Reflect.set(lastActiveNoteIdReference, "current", noteId);
        setActiveNoteId(noteId);
        rowVirtualizer.scrollToIndex(index, {
          align: resolveScrollAlign(request.pinToTop),
        });
      },
      queueFocusByNoteId = function queueFocusByNoteId(
        noteId: number,
        request: RowActivationOptions,
      ): void {
        const index = navigationRows.findIndex((note) => note.id === noteId);

        if (index === -1) {
          return;
        }

        queueFocus(noteId, index, request);
      },
      reclaimFocusedRow = function reclaimFocusedRow(
        noteId: number,
        element: LockedHTMLElement,
      ): void {
        if (
          focusedRowIdReference.current === noteId &&
          document.activeElement === document.body
        ) {
          // The active row was scrolled out of the virtualized window (unmounting
          // Drops focus to <body> with no blur event) and has now remounted:
          // Reclaim focus without scrolling, since the user put it here.
          element.focus({ preventScroll: true });
        }
      },
      requestFocus = function requestFocus(
        noteId: number | undefined,
        { after, pinToTop = false, selector }: FocusRequestOptions = {},
      ): void {
        if (noteId === undefined) {
          return;
        }

        const element = rowElementMapReference.current.get(noteId);

        if (element) {
          activateRow(noteId, element, { after, pinToTop, selector });
          return;
        }

        queueFocusByNoteId(noteId, { after, pinToTop, selector });
      },
      focusRowByNoteId = function focusRowByNoteId(
        noteId: number | undefined,
        options: FocusRequestOptions = {},
      ): void {
        requestFocus(noteId, options);
      },
      focusFirstRow = function focusFirstRow(): void {
        if (navigationRows.length > 0) {
          focusRowByNoteId(navigationRows[0].id);
        }
      },
      focusLastRow = function focusLastRow(): void {
        const lastRow = navigationRows.at(-1);

        if (lastRow) {
          focusRowByNoteId(lastRow.id);
        }
      },
      registerRowElement = function registerRowElement(
        noteId: number,
        element: LockedHTMLElement | null | undefined,
      ): void {
        if (!element) {
          rowElementMapReference.current.delete(noteId);
          return;
        }

        rowElementMapReference.current.set(noteId, element);

        const pending = pendingFocusReference.current;

        if (pending?.noteId === noteId) {
          Reflect.set(pendingFocusReference, "current", undefined);
          activateRow(noteId, element, pending);
          return;
        }

        reclaimFocusedRow(noteId, element);
      },
      handOffToFilters = function handOffToFilters(
        onBeforeFirst: (() => void) | undefined,
      ): void {
        clearRowCursor();
        onBeforeFirst?.();
      };

    return {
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
  };

export default useTableCursorFocus;
