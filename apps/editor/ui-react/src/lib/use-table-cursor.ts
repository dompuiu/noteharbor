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
import tableCursorHelpersModule from "./table-cursor-helpers";
import useTableCursorFocus from "./use-table-cursor-focus";
import useTableCursorNavigation from "./use-table-cursor-navigation";
import useVirtualizer from "./use-virtualizer";

type VirtualizerMeasureElement<Item extends Element = HTMLTableRowElement> = (
  node: Item | null,
) => void;

// The virtualized row cursor both note tables share: the scroller, the
// Virtualizer window, the row-element registry, pending focus for rows that
// Have not mounted yet, and the move/page/reveal helpers. Screen-specific
// Focus behaviour arrives as `after` callbacks so the cursor stays one
// Mechanism.
const { DEFAULT_OVERSCAN, DEFAULT_ROW_HEIGHT, resolveBottomSpacerHeight } =
    tableCursorHelpersModule,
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
      focusActions = useTableCursorFocus({
        focusedRowIdReference,
        lastActiveNoteIdReference,
        navigationRows,
        pendingFocusReference,
        rowElementMapReference,
        rowVirtualizer,
        scrollReference,
        setActiveNoteId,
      }),
      navigationActions = useTableCursorNavigation({
        focusRowByNoteId: focusActions.focusRowByNoteId,
        focusedRowIdReference,
        handOffToFilters: focusActions.handOffToFilters,
        navigationRows,
        rowElementMapReference,
        rowHeight,
        rowVirtualizer,
        rows,
        scrollReference,
      }),
      {
        cancelPendingFocus,
        clearRowCursor,
        ensureRowVisible,
        focusFirstRow,
        focusLastRow,
        focusRowByNoteId,
        markActiveNote,
        pinRowToTop,
        registerRowElement,
        requestFocus,
      } = focusActions,
      { moveRowFocus, pageRows, revealRow } = navigationActions;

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
