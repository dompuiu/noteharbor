import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useRef,
  useState,
} from "react";
import type {
  ReactVirtualizerOptions,
  ScrollToOptions,
  VirtualItem,
} from "@tanstack/react-virtual";
import type DomainTypes from "../types/domain";
import shouldHandOffToFilters from "./filter-focus-memory";
import useVirtualizer from "./use-virtualizer";

type VirtualizerMeasureElement<Item extends Element = HTMLTableRowElement> = (
  node: Item | null,
) => void;

// The virtualized row cursor both note tables share: the scroller, the
// Virtualizer window, the row-element registry, pending focus for rows that
// Have not mounted yet, and the move/page/reveal helpers. Screen-specific
// Focus behaviour arrives as `after` callbacks so the cursor stays one
// Mechanism.
const DEFAULT_OVERSCAN = 4,
  DEFAULT_ROW_HEIGHT = 45,
  resolveScrollAlign = function resolveScrollAlign(
    isPinToTop: boolean,
  ): "start" | "auto" {
    if (isPinToTop) {
      return "start";
    }
    return "auto";
  },
  resolveBottomSpacerHeight = function resolveBottomSpacerHeight(
    lastVirtualRow: { readonly end: number } | undefined,
    rowVirtualizer: { readonly getTotalSize: () => number },
  ): number {
    if (lastVirtualRow) {
      return rowVirtualizer.getTotalSize() - lastVirtualRow.end;
    }
    return 0;
  },
  resolveCurrentRowElement = function resolveCurrentRowElement(
    rowElements: Readonly<Map<number, LockedHTMLElement>>,
    focusedRowId: number | undefined,
    currentIndex: number,
  ): LockedHTMLElement | undefined {
    if (currentIndex === 0 && focusedRowId !== undefined) {
      return rowElements.get(focusedRowId) ?? undefined;
    }
    return undefined;
  },
  resolveMoveBaseIndex = function resolveMoveBaseIndex(
    currentIndex: number,
    offset: number,
  ): number {
    if (currentIndex !== -1) {
      return currentIndex;
    }
    if (offset > 0) {
      return -1;
    }
    return 0;
  },
  resolvePageBaseIndex = function resolvePageBaseIndex(
    currentIndex: number,
    firstVisibleIndex: number,
    rowCount: number,
  ): number {
    if (currentIndex !== -1) {
      return currentIndex;
    }
    return Math.min(Math.max(firstVisibleIndex, 0), rowCount - 1);
  },
  resolveClampedIndex = function resolveClampedIndex(
    baseIndex: number,
    delta: number,
    rowCount: number,
  ): number {
    return Math.min(Math.max(baseIndex + delta, 0), rowCount - 1);
  },
  resolveAfterFocus = function resolveAfterFocus(
    targetId: number,
    onAfterFocus: ((noteId: number) => void) | undefined,
  ): (() => void) | undefined {
    if (onAfterFocus) {
      return () => {
        onAfterFocus(targetId);
      };
    }
    return undefined;
  },
  focusControlFor = function focusControlFor(
    element: LockedHTMLElement,
    selector: string | undefined,
  ): LockedHTMLElement | HTMLElement | undefined {
    if (selector !== undefined && selector.length > 0) {
      return element.querySelector<HTMLElement>(selector) ?? undefined;
    }
    return element;
  },
  focusElement = function focusElement(
    element: LockedHTMLElement,
    selector: string | undefined,
  ): void {
    const control = focusControlFor(element, selector);

    (control ?? element).focus({ preventScroll: true });
  },
  useTableCursor = function useTableCursor({
    indexRows,
    overscan = DEFAULT_OVERSCAN,
    rowHeight = DEFAULT_ROW_HEIGHT,
    rows,
  }: UseTableCursorOptions): {
    activeNoteId: number | undefined;
    bottomSpacerHeight: number;
    cancelPendingFocus: () => void;
    clearRowCursor: () => void;
    ensureRowVisible: (element: LockedHTMLElement) => void;
    focusFirstRow: () => void;
    focusLastRow: () => void;
    focusRowByNoteId: (
      noteId: number | undefined,
      options?: FocusRequestOptions,
    ) => void;
    focusedRowIdRef: RefObject<number | undefined>;
    lastActiveNoteIdRef: RefObject<number | undefined>;
    markActiveNote: (noteId: number) => void;
    moveRowFocus: (
      offset: number,
      { onAfterFocus, onBeforeFirst }?: MoveRowFocusOptions,
    ) => number | undefined;
    pageRows: (
      direction: number,
      { onAfterFocus }?: PageRowsOptions,
    ) => number | undefined;
    pinRowToTop: (element: LockedHTMLElement) => void;
    registerRowElement: (
      noteId: number,
      element: LockedHTMLElement | null | undefined,
    ) => void;
    requestFocus: (
      noteId: number | undefined,
      { after, pinToTop, selector }?: FocusRequestOptions,
    ) => void;
    revealRow: (noteId: number) => void;
    rowElementMapRef: RefObject<Map<number, LockedHTMLElement>>;
    rowVirtualizer: {
      getTotalSize: () => number;
      getVirtualItems: () => VirtualItem[];
      measureElement: VirtualizerMeasureElement;
      options: Readonly<
        Omit<
          ReactVirtualizerOptions<HTMLDivElement, HTMLTableRowElement>,
          "observeElementRect" | "observeElementOffset" | "scrollToFn"
        >
      >;
      renderVersion: number;
      scrollToIndex: (
        index: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
      scrollToOffset: (
        toOffset: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
    };
    scrollRef: RefObject<HTMLDivElement | null>;
    setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
    topSpacerHeight: number;
    virtualRows: VirtualItem[];
  } {
    const scrollReference = useRef<HTMLDivElement | null>(null),
      rowElementMapReference = useRef<Map<number, LockedHTMLElement>>(
        new Map(),
      ),
      focusedRowIdReference = useRef<number | undefined>(undefined),
      lastActiveNoteIdReference = useRef<number | undefined>(undefined),
      pendingFocusReference = useRef<PendingFocus | undefined>(undefined),
      [activeNoteId, setActiveNoteId] = useState<number | undefined>(),
      navigationRows = indexRows ?? rows,
      rowVirtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
        count: rows.length,
        // Rows are one line and never wrap, so their height is fixed. Without
        // Dynamic measurement the offsets are pure arithmetic, which lets the
        // Virtualizer skip the synchronous render on every scroll tick.
        estimateSize: () => rowHeight,
        getScrollElement: () => scrollReference.current,
        overscan,
        useFlushSync: false,
      }),
      virtualRows = rowVirtualizer.getVirtualItems(),
      topSpacerHeight = virtualRows[0]?.start ?? 0,
      lastVirtualRow = virtualRows.at(-1),
      bottomSpacerHeight = resolveBottomSpacerHeight(
        lastVirtualRow,
        rowVirtualizer,
      ),
      ensureRowVisible = function ensureRowVisible(
        element: LockedHTMLElement,
      ): void {
        const scroller = scrollReference.current;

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
      pinRowToTop = function pinRowToTop(element: LockedHTMLElement): void {
        const scroller = scrollReference.current;

        if (!scroller) {
          return;
        }

        {
          const headerBottom =
            scroller.querySelector("thead")?.getBoundingClientRect().bottom ??
            0;
          scroller.scrollTop +=
            element.getBoundingClientRect().top - headerBottom;
        }
      },
      revealElement = function revealElement(
        element: LockedHTMLElement,
        isPinToTop: boolean,
      ): void {
        if (isPinToTop) {
          pinRowToTop(element);
        } else {
          ensureRowVisible(element);
        }
      },
      markActiveNote = function markActiveNote(noteId: number): void {
        lastActiveNoteIdReference.current = noteId;
        setActiveNoteId(noteId);
      },
      clearRowCursor = function clearRowCursor(): void {
        // The keyboard cursor is focus memory plus paint: both must drop together.
        focusedRowIdReference.current = undefined;
        setActiveNoteId(undefined);
      },
      cancelPendingFocus = function cancelPendingFocus(): void {
        pendingFocusReference.current = undefined;
      },
      activateRow = function activateRow(
        noteId: number,
        element: LockedHTMLElement,
        options: {
          readonly after?: () => void;
          readonly pinToTop: boolean;
          readonly selector: string | undefined;
        },
      ): void {
        focusElement(element, options.selector);
        focusedRowIdReference.current = noteId;
        lastActiveNoteIdReference.current = noteId;
        setActiveNoteId(noteId);
        revealElement(element, options.pinToTop);
        options.after?.();
      },
      queueFocus = function queueFocus(
        noteId: number,
        index: number,
        request: {
          readonly after?: () => void;
          readonly pinToTop: boolean;
          readonly selector: string | undefined;
        },
      ): void {
        pendingFocusReference.current = {
          after: request.after,
          noteId,
          pinToTop: request.pinToTop,
          selector: request.selector,
        };
        lastActiveNoteIdReference.current = noteId;
        setActiveNoteId(noteId);
        rowVirtualizer.scrollToIndex(index, {
          align: resolveScrollAlign(request.pinToTop),
        });
      },
      queueFocusByNoteId = function queueFocusByNoteId(
        noteId: number,
        request: {
          readonly after?: () => void;
          readonly pinToTop: boolean;
          readonly selector: string | undefined;
        },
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
          pendingFocusReference.current = undefined;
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
      },
      moveRowFocus = function moveRowFocus(
        offset: number,
        { onAfterFocus, onBeforeFirst }: MoveRowFocusOptions = {},
      ): number | undefined {
        if (navigationRows.length === 0) {
          return undefined;
        }

        const focusedRowId = focusedRowIdReference.current,
          currentIndex = navigationRows.findIndex(
            (note) => note.id === focusedRowId,
          ),
          currentElement = resolveCurrentRowElement(
            rowElementMapReference.current,
            focusedRowId,
            currentIndex,
          );

        if (
          shouldHandOffToFilters({
            activeElement: document.activeElement ?? undefined,
            currentIndex,
            offset,
            rowElement: currentElement,
          })
        ) {
          handOffToFilters(onBeforeFirst);
          return undefined;
        }

        {
          const baseIndex = resolveMoveBaseIndex(currentIndex, offset),
            nextIndex = resolveClampedIndex(
              baseIndex,
              offset,
              navigationRows.length,
            ),
            targetId = navigationRows[nextIndex].id;

          focusRowByNoteId(targetId, {
            after: resolveAfterFocus(targetId, onAfterFocus),
          });
          return targetId;
        }
      },
      pageRows = function pageRows(
        direction: number,
        { onAfterFocus }: PageRowsOptions = {},
      ): number | undefined {
        const scroller = scrollReference.current;

        if (!scroller || navigationRows.length === 0) {
          return undefined;
        }

        {
          const headerHeight =
              scroller.querySelector("thead")?.offsetHeight ?? 0,
            pageSize = Math.max(
              1,
              Math.floor((scroller.clientHeight - headerHeight) / rowHeight),
            ),
            currentIndex = navigationRows.findIndex(
              (note) => note.id === focusedRowIdReference.current,
            ),
            // No focus yet (fresh load, Esc to the anchor): anchor on the current
            // First visible row so the first press already jumps a full page.
            firstVisibleIndex = rowVirtualizer.getVirtualItems()[0]?.index ?? 0,
            baseIndex = resolvePageBaseIndex(
              currentIndex,
              firstVisibleIndex,
              navigationRows.length,
            ),
            targetIndex = resolveClampedIndex(
              baseIndex,
              direction * pageSize,
              navigationRows.length,
            ),
            target = navigationRows.at(targetIndex);

          // Focus drives the scrolling (scrollToIndex for virtualized rows, top-pin
          // For mounted ones) so the target lands as the first row below the sticky
          // Header.
          if (target) {
            focusRowByNoteId(target.id, {
              after: resolveAfterFocus(target.id, onAfterFocus),
              pinToTop: true,
            });
          }

          return target?.id ?? undefined;
        }
      },
      revealRow = function revealRow(noteId: number): void {
        const index = rows.findIndex((note) => note.id === noteId);

        if (index === -1) {
          return;
        }

        {
          const element = rowElementMapReference.current.get(noteId);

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
      focusedRowIdRef: focusedRowIdReference,
      lastActiveNoteIdRef: lastActiveNoteIdReference,
      markActiveNote,
      moveRowFocus,
      pageRows,
      pinRowToTop,
      registerRowElement,
      requestFocus,
      revealRow,
      rowElementMapRef: rowElementMapReference,
      rowVirtualizer,
      scrollRef: scrollReference,
      setActiveNoteId,
      topSpacerHeight,
      virtualRows,
    };
  };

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

interface MoveRowFocusOptions {
  readonly onAfterFocus?: (noteId: number) => void;
  readonly onBeforeFirst?: () => void;
}

interface PageRowsOptions {
  readonly onAfterFocus?: (noteId: number) => void;
}

interface UseTableCursorOptions {
  readonly indexRows?: readonly DomainTypes.Note[];
  readonly overscan?: number;
  readonly rowHeight?: number;
  readonly rows: readonly DomainTypes.Note[];
}

export default useTableCursor;
