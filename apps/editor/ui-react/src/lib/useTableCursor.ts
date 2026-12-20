import { useRef, useState } from "react";
import { useVirtualizer } from "./useVirtualizer";
import type { Note } from "../types/domain";
import { shouldHandOffToFilters } from "./filterFocusMemory";

let DEFAULT_OVERSCAN = 4,
  DEFAULT_ROW_HEIGHT = 45;

// The virtualized row cursor both note tables share: the scroller, the
// Virtualizer window, the row-element registry, pending focus for rows that
// Have not mounted yet, and the move/page/reveal helpers. Screen-specific
// Focus behaviour arrives as `after` callbacks so the cursor stays one
// Mechanism.
export const useTableCursor = function useTableCursor({
  indexRows = null,
  overscan = DEFAULT_OVERSCAN,
  rowHeight = DEFAULT_ROW_HEIGHT,
  rows,
}: UseTableCursorOptions) {
  const scrollRef = useRef<HTMLDivElement | null>(null),
    rowElementMapRef = useRef<Map<number, HTMLElement>>(new Map()),
    focusedRowIdRef = useRef<number | null>(null),
    lastActiveNoteIdRef = useRef<number | null>(null),
    pendingFocusRef = useRef<PendingFocus | null>(null),
    [activeNoteId, setActiveNoteId] = useState<number | null>(null),
    navigationRows = indexRows ?? rows,
    rowVirtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
      count: rows.length,
      // Rows are one line and never wrap, so their height is fixed. Without
      // Dynamic measurement the offsets are pure arithmetic, which lets the
      // Virtualizer skip the synchronous render on every scroll tick.
      estimateSize: () => rowHeight,
      getScrollElement: () => scrollRef.current,
      overscan,
      useFlushSync: false,
    }),
    virtualRows = rowVirtualizer.getVirtualItems(),
    topSpacerHeight = virtualRows[0]?.start ?? 0,
    lastVirtualRow = virtualRows.at(-1),
    bottomSpacerHeight = lastVirtualRow
      ? rowVirtualizer.getTotalSize() - lastVirtualRow.end
      : 0;

  let ensureRowVisible = function ensureRowVisible(element: HTMLElement): void {
      const scroller = scrollRef.current;

      if (!scroller) {
        return;
      }

      {
        const headerBottom =
            scroller.querySelector("thead")?.getBoundingClientRect().bottom ??
            0,
          scrollerBox = scroller.getBoundingClientRect(),
          rowBox = element.getBoundingClientRect();

        if (rowBox.top < headerBottom) {
          scroller.scrollTop -= headerBottom - rowBox.top;
        } else if (rowBox.bottom > scrollerBox.bottom) {
          scroller.scrollTop += rowBox.bottom - scrollerBox.bottom;
        }
      }
    },
    pinRowToTop = function pinRowToTop(element: HTMLElement): void {
      const scroller = scrollRef.current;

      if (!scroller) {
        return;
      }

      {
        const headerBottom =
          scroller.querySelector("thead")?.getBoundingClientRect().bottom ?? 0;
        scroller.scrollTop +=
          element.getBoundingClientRect().top - headerBottom;
      }
    },
    revealElement = function revealElement(
      element: HTMLElement,
      pinToTop: boolean,
    ): void {
      if (pinToTop) {
        pinRowToTop(element);
      } else {
        ensureRowVisible(element);
      }
    },
    markActiveNote = function markActiveNote(noteId: number): void {
      lastActiveNoteIdRef.current = noteId;
      setActiveNoteId(noteId);
    },
    clearRowCursor = function clearRowCursor(): void {
      // The keyboard cursor is focus memory plus paint: both must drop together.
      focusedRowIdRef.current = null;
      setActiveNoteId(null);
    },
    cancelPendingFocus = function cancelPendingFocus(): void {
      pendingFocusRef.current = null;
    },
    requestFocus = function requestFocus(
      noteId: number | null,
      { after, pinToTop = false, selector = null }: FocusRequestOptions = {},
    ): void {
      if (noteId == null) {
        return;
      }

      const element = rowElementMapRef.current.get(noteId);

      if (element) {
        const control = selector
          ? element.querySelector<HTMLElement>(selector)
          : element;

        (control ?? element).focus({ preventScroll: true });
        focusedRowIdRef.current = noteId;
        lastActiveNoteIdRef.current = noteId;
        setActiveNoteId(noteId);
        revealElement(element, pinToTop);
        after?.();
        return;
      }

      {
        const index = navigationRows.findIndex((note) => note.id === noteId);

        if (index === -1) {
          return;
        }

        pendingFocusRef.current = { after, noteId, pinToTop, selector };
        lastActiveNoteIdRef.current = noteId;
        setActiveNoteId(noteId);
        rowVirtualizer.scrollToIndex(index, {
          align: pinToTop ? "start" : "auto",
        });
      }
    },
    focusRowByNoteId = function focusRowByNoteId(
      noteId: number | null,
      options: FocusRequestOptions = {},
    ): void {
      requestFocus(noteId, options);
    },
    focusFirstRow = function focusFirstRow(): void {
      if (navigationRows[0]) {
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
      element: HTMLElement | null | undefined,
    ): void {
      if (!element) {
        rowElementMapRef.current.delete(noteId);
        return;
      }

      rowElementMapRef.current.set(noteId, element);

      const pending = pendingFocusRef.current;

      if (pending?.noteId === noteId) {
        pendingFocusRef.current = null;
        const control = pending.selector
          ? element.querySelector<HTMLElement>(pending.selector)
          : element;

        (control ?? element).focus({ preventScroll: true });
        focusedRowIdRef.current = noteId;
        lastActiveNoteIdRef.current = noteId;
        setActiveNoteId(noteId);
        revealElement(element, pending.pinToTop);
        pending.after?.();
        return;
      }

      if (
        focusedRowIdRef.current === noteId &&
        document.activeElement === document.body
      ) {
        // The active row was scrolled out of the virtualized window (unmounting
        // Drops focus to <body> with no blur event) and has now remounted:
        // Reclaim focus without scrolling, since the user put it here.
        element.focus({ preventScroll: true });
      }
    },
    moveRowFocus = function moveRowFocus(
      offset: number,
      { onAfterFocus, onBeforeFirst }: MoveRowFocusOptions = {},
    ): number | null {
      if (navigationRows.length === 0) {
        return null;
      }

      const focusedRowId = focusedRowIdRef.current,
        currentIndex = navigationRows.findIndex(
          (note) => note.id === focusedRowId,
        ),
        currentElement =
          currentIndex === 0 && focusedRowId != null
            ? (rowElementMapRef.current.get(focusedRowId) ?? null)
            : null;

      if (
        shouldHandOffToFilters({
          activeElement: document.activeElement,
          currentIndex,
          offset,
          rowElement: currentElement,
        })
      ) {
        clearRowCursor();
        onBeforeFirst?.();
        return null;
      }

      {
        const baseIndex =
            currentIndex !== -1 ? currentIndex : offset > 0 ? -1 : 0,
          nextIndex = Math.min(
            Math.max(baseIndex + offset, 0),
            navigationRows.length - 1,
          ),
          targetId = navigationRows[nextIndex].id;

        focusRowByNoteId(targetId, {
          after: onAfterFocus ? () => onAfterFocus(targetId) : undefined,
        });
        return targetId;
      }
    },
    pageRows = function pageRows(
      direction: number,
      { onAfterFocus }: PageRowsOptions = {},
    ): number | null {
      const scroller = scrollRef.current;

      if (!scroller || navigationRows.length === 0) {
        return null;
      }

      {
        const headerHeight = scroller.querySelector("thead")?.offsetHeight ?? 0,
          pageSize = Math.max(
            1,
            Math.floor((scroller.clientHeight - headerHeight) / rowHeight),
          ),
          currentIndex = navigationRows.findIndex(
            (note) => note.id === focusedRowIdRef.current,
          ),
          // No focus yet (fresh load, Esc to the anchor): anchor on the current
          // First visible row so the first press already jumps a full page.
          firstVisibleIndex = rowVirtualizer.getVirtualItems()[0]?.index ?? 0,
          baseIndex =
            currentIndex !== -1
              ? currentIndex
              : Math.min(
                  Math.max(firstVisibleIndex, 0),
                  navigationRows.length - 1,
                ),
          targetIndex = Math.min(
            Math.max(baseIndex + direction * pageSize, 0),
            navigationRows.length - 1,
          ),
          target = navigationRows.at(targetIndex);

        // Focus drives the scrolling (scrollToIndex for virtualized rows, top-pin
        // For mounted ones) so the target lands as the first row below the sticky
        // Header.
        if (target) {
          focusRowByNoteId(target.id, {
            after: onAfterFocus ? () => onAfterFocus(target.id) : undefined,
            pinToTop: true,
          });
        }

        return target?.id ?? null;
      }
    },
    revealRow = function revealRow(noteId: number): void {
      const index = rows.findIndex((note) => note.id === noteId);

      if (index === -1) {
        return;
      }

      {
        const element = rowElementMapRef.current.get(noteId);

        if (element) {
          ensureRowVisible(element);
          return;
        }
      }

      rowVirtualizer.scrollToIndex(index, { align: "center" });
    };

  return {
    activeNoteId,
    bottomSpacerHeight,
    cancelPendingFocus,
    clearRowCursor,
    ensureRowVisible,
    focusFirstRow,
    focusLastRow,
    focusRowByNoteId,
    focusedRowIdRef,
    lastActiveNoteIdRef,
    markActiveNote,
    moveRowFocus,
    pageRows,
    pinRowToTop,
    registerRowElement,
    requestFocus,
    revealRow,
    rowElementMapRef,
    rowVirtualizer,
    scrollRef,
    setActiveNoteId,
    topSpacerHeight,
    virtualRows,
  };
};

interface FocusRequestOptions {
  after?: () => void;
  pinToTop?: boolean;
  selector?: string | null;
}

interface PendingFocus {
  after?: () => void;
  noteId: number;
  pinToTop: boolean;
  selector: string | null;
}

interface MoveRowFocusOptions {
  onAfterFocus?: (noteId: number) => void;
  onBeforeFirst?: () => void;
}

interface PageRowsOptions {
  onAfterFocus?: (noteId: number) => void;
}

interface UseTableCursorOptions {
  indexRows?: readonly Note[] | null;
  overscan?: number;
  rowHeight?: number;
  rows: readonly Note[];
}
