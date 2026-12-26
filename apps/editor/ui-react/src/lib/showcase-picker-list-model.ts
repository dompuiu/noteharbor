"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type { ScrollToOptions } from "@tanstack/react-virtual";
import domTypeGuards from "./dom-guards";
import showcasePickerListHelpersModule from "./showcase-picker-list-helpers";
import useShowcasePickerListKeys from "./use-showcase-picker-list-keys";
import useShowcasePickerRowFocus from "./use-showcase-picker-row-focus";
import useShowcasePickerThumbPreview from "./use-showcase-picker-thumb-preview";
import useVirtualizer from "./use-virtualizer";

type VirtualizerMeasureElement<Item extends Element = Element> = (
  node: Item | null,
) => void;

interface UseShowcasePickerListOptions {
  readonly visible: readonly DomainTypes.Note[];
  readonly addedIds: Readonly<Set<number>>;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
  } | null>;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly resetKey: string;
}

interface PickerVirtualRow {
  readonly index: number;
  readonly start: number;
}

interface PickerListVirtualizer {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => readonly PickerVirtualRow[];
  readonly measureElement: VirtualizerMeasureElement;
  readonly renderVersion: number;
  readonly scrollToIndex: (
    index: number,
    options?: Readonly<ScrollToOptions>,
  ) => void;
  readonly scrollToOffset: (
    toOffset: number,
    options?: Readonly<ScrollToOptions>,
  ) => void;
}

interface PickerListVirtualizerState {
  readonly activeNoteIdReference: LockedReferenceObject<number | undefined>;
  readonly rowVirtualizer: PickerListVirtualizer;
  readonly totalSize: number;
  readonly virtualRows: readonly PickerVirtualRow[];
}

interface PickerListParts {
  readonly keys: ReturnType<typeof useShowcasePickerListKeys>;
  readonly rowFocus: ReturnType<typeof useShowcasePickerRowFocus>;
  readonly scrollbarWidth: number;
  readonly thumb: ReturnType<typeof useShowcasePickerThumbPreview>;
  readonly virtualizer: PickerListVirtualizerState;
}

interface PickerListThumbPreview {
  readonly noteId: number;
  readonly offsetY: number;
}

interface ShowcasePickerListResult {
  readonly focusFirstRow: () => void;
  readonly handleListKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly hideThumbPreview: (noteId: number) => void;
  readonly registerRowElement: (
    noteId: number,
    element?: LockedHTMLDivElement | null,
  ) => void;
  readonly registerThumbElement: (
    noteId: number,
    element?: LockedHTMLElement | null,
  ) => void;
  readonly rowVirtualizer: PickerListVirtualizer;
  readonly scrollbarWidth: number;
  readonly setActiveRow: (noteId: number | undefined) => void;
  readonly showThumbPreview: (noteId: number) => void;
  readonly thumbPreview: PickerListThumbPreview | undefined;
  readonly totalSize: number;
  readonly useVirtualList: boolean;
  readonly virtualRows: readonly PickerVirtualRow[];
}

const { ROW_ESTIMATE } = showcasePickerListHelpersModule,
  measureListScrollbarWidth = function measureListScrollbarWidth(
    list: LockedHTMLDivElement,
    setScrollbarWidth: Dispatch<SetStateAction<number>>,
  ): void {
    const width = Math.max(0, list.offsetWidth - list.clientWidth);
    setScrollbarWidth((current) => {
      if (current === width) {
        return current;
      }
      return width;
    });
  },
  startScrollbarObservation = function startScrollbarObservation(
    list: LockedHTMLDivElement,
    setScrollbarWidth: Dispatch<SetStateAction<number>>,
  ): (() => void) | undefined {
    const measure = function measure(): void {
      measureListScrollbarWidth(list, setScrollbarWidth);
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    {
      const observer = new ResizeObserver(measure);
      observer.observe(domTypeGuards.requireElement(list));
      return (): void => {
        observer.disconnect();
      };
    }
  },
  // The header sits outside the scrolling list, so it has to reserve the same
  // Scrollbar gutter the rows lose. Measuring it keeps every column on the
  // Row's own x position whether or not the list overflows.
  usePickerScrollbarWidth = function usePickerScrollbarWidth(
    listReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    visibleLength: number,
  ): number {
    const [scrollbarWidth, setScrollbarWidth] = useState(0);
    useEffect((): undefined | (() => void) => {
      const list = listReference.current;
      if (!list) {
        return undefined;
      }
      return startScrollbarObservation(list, setScrollbarWidth);
    }, [listReference, visibleLength]);
    return scrollbarWidth;
  },
  resolvePickerScrollElement = function resolvePickerScrollElement(
    listReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): Element | null {
    const element = listReference.current;
    if (!element) {
      return document.documentElement.parentElement;
    }
    return domTypeGuards.requireElement(element);
  },
  usePickerListVirtualizer = function usePickerListVirtualizer(
    listReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    visible: readonly DomainTypes.Note[],
  ): PickerListVirtualizerState {
    const activeNoteIdReference = useRef<number | undefined>(undefined),
      rowVirtualizer = useVirtualizer({
        count: visible.length,
        estimateSize: () => ROW_ESTIMATE,
        getScrollElement: (): Element | null =>
          resolvePickerScrollElement(listReference),
        overscan: 10,
      });
    return {
      activeNoteIdReference,
      rowVirtualizer,
      totalSize: rowVirtualizer.getTotalSize(),
      virtualRows: rowVirtualizer.getVirtualItems(),
    };
  },
  usePickerRowFocusController = function usePickerRowFocusController(
    options: UseShowcasePickerListOptions,
    activeNoteIdReference: LockedReferenceObject<number | undefined>,
    rowVirtualizer: PickerListVirtualizer,
  ): ReturnType<typeof useShowcasePickerRowFocus> {
    return useShowcasePickerRowFocus({
      activeNoteIdRef: activeNoteIdReference,
      addedIds: options.addedIds,
      listRef: options.listRef,
      resetKey: options.resetKey,
      rowVirtualizer,
      visible: options.visible,
    });
  },
  usePickerListKeysController = function usePickerListKeysController(
    options: UseShowcasePickerListOptions,
    activeNoteIdReference: LockedReferenceObject<number | undefined>,
    rowFocus: ReturnType<typeof useShowcasePickerRowFocus>,
  ): ReturnType<typeof useShowcasePickerListKeys> {
    return useShowcasePickerListKeys({
      activeNoteIdRef: activeNoteIdReference,
      addedIds: options.addedIds,
      filterBarRef: options.filterBarRef,
      focusRow: rowFocus.focusRow,
      listRef: options.listRef,
      setActiveRow: rowFocus.setActiveRow,
      visible: options.visible,
    });
  },
  buildShowcasePickerListResult = function buildShowcasePickerListResult(
    parts: PickerListParts,
  ): ShowcasePickerListResult {
    return {
      focusFirstRow: parts.rowFocus.focusFirstRow,
      handleListKeyDown: parts.keys.handleListKeyDown,
      hideThumbPreview: parts.thumb.hideThumbPreview,
      registerRowElement: parts.rowFocus.registerRowElement,
      registerThumbElement: parts.thumb.registerThumbElement,
      rowVirtualizer: parts.virtualizer.rowVirtualizer,
      scrollbarWidth: parts.scrollbarWidth,
      setActiveRow: parts.rowFocus.setActiveRow,
      showThumbPreview: parts.thumb.showThumbPreview,
      thumbPreview: parts.thumb.thumbPreview,
      totalSize: parts.virtualizer.totalSize,
      useVirtualList: parts.virtualizer.virtualRows.length > 0,
      virtualRows: parts.virtualizer.virtualRows,
    };
  },
  usePickerListScrollState = function usePickerListScrollState(
    options: UseShowcasePickerListOptions,
  ): {
    readonly scrollbarWidth: number;
    readonly virtualizer: PickerListVirtualizerState;
  } {
    const scrollbarWidth = usePickerScrollbarWidth(
        options.listRef,
        options.visible.length,
      ),
      virtualizer = usePickerListVirtualizer(options.listRef, options.visible);
    return { scrollbarWidth, virtualizer };
  },
  usePickerListRowControllers = function usePickerListRowControllers(
    options: UseShowcasePickerListOptions,
    activeNoteIdReference: LockedReferenceObject<number | undefined>,
    rowVirtualizer: PickerListVirtualizer,
  ): {
    readonly keys: ReturnType<typeof useShowcasePickerListKeys>;
    readonly rowFocus: ReturnType<typeof useShowcasePickerRowFocus>;
  } {
    const rowFocus = usePickerRowFocusController(
        options,
        activeNoteIdReference,
        rowVirtualizer,
      ),
      keys = usePickerListKeysController(
        options,
        activeNoteIdReference,
        rowFocus,
      );
    return { keys, rowFocus };
  },
  // The picker's listbox: virtualization, the row cursor, the keyboard map and
  // The thumbnail preview bubble. The shell owns filtering and selection; this
  // Hook owns what the list paints and where focus lands.
  useShowcasePickerListModel = function useShowcasePickerListModel(
    options: UseShowcasePickerListOptions,
  ): ShowcasePickerListResult {
    const scrollState = usePickerListScrollState(options),
      rowControllers = usePickerListRowControllers(
        options,
        scrollState.virtualizer.activeNoteIdReference,
        scrollState.virtualizer.rowVirtualizer,
      ),
      thumb = useShowcasePickerThumbPreview({ listRef: options.listRef });
    return buildShowcasePickerListResult({
      ...scrollState,
      ...rowControllers,
      thumb,
    });
  },
  showcasePickerListModelModule = {
    useShowcasePickerListModel,
  };

export default showcasePickerListModelModule;
