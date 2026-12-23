import type {
  ReactVirtualizerOptions,
  ScrollToOptions,
  VirtualItem,
} from "@tanstack/react-virtual";
import { useEffect, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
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

const { ROW_ESTIMATE } = showcasePickerListHelpersModule,
  // The picker's listbox: virtualization, the row cursor, the keyboard map and
  // The thumbnail preview bubble. The shell owns filtering and selection; this
  // Hook owns what the list paints and where focus lands.
  useShowcasePickerList = function useShowcasePickerList({
    visible,
    addedIds,
    filterBarRef,
    listRef,
    resetKey,
  }: UseShowcasePickerListOptions): {
    focusFirstRow: () => void;
    handleListKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    ) => void;
    hideThumbPreview: (noteId: number) => void;
    registerRowElement: (
      noteId: number,
      element?: LockedHTMLDivElement | null,
    ) => void;
    registerThumbElement: (
      noteId: number,
      element?: LockedHTMLElement | null,
    ) => void;
    rowVirtualizer: {
      getTotalSize: () => number;
      getVirtualItems: () => VirtualItem[];
      measureElement: VirtualizerMeasureElement;
      options: Readonly<
        Omit<
          ReactVirtualizerOptions<Element, Element>,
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
    scrollbarWidth: number;
    setActiveRow: (noteId: number | undefined) => void;
    showThumbPreview: (noteId: number) => void;
    thumbPreview: ThumbPreview | undefined;
    totalSize: number;
    useVirtualList: boolean;
    virtualRows: VirtualItem[];
  } {
    const [scrollbarWidth, setScrollbarWidth] = useState(0);

    // The header sits outside the scrolling list, so it has to reserve the same
    // Scrollbar gutter the rows lose. Measuring it keeps every column on the
    // Row's own x position whether or not the list overflows.
    useEffect((): undefined | (() => void) => {
      const measure = function measure(): void {
          const list = listRef.current;

          if (!list) {
            return;
          }

          {
            const width = Math.max(0, list.offsetWidth - list.clientWidth);

            setScrollbarWidth((current) => {
              if (current === width) {
                return current;
              }
              return width;
            });
          }
        },
        list = listRef.current;

      measure();

      if (!list || typeof ResizeObserver === "undefined") {
        return undefined;
      }

      {
        const observer = new ResizeObserver(measure);
        observer.observe(domTypeGuards.requireElement(list));
        return (): void => {
          observer.disconnect();
        };
      }
    }, [listRef, visible.length]);

    {
      const activeNoteIdReference = useRef<number | undefined>(undefined),
        rowVirtualizer = useVirtualizer({
          count: visible.length,
          estimateSize: () => ROW_ESTIMATE,
          getScrollElement: function getScrollElement(): Element | null {
            const element = listRef.current;
            if (!element) {
              return document.documentElement.parentElement;
            }
            return domTypeGuards.requireElement(element);
          },
          overscan: 10,
        }),
        virtualRows = rowVirtualizer.getVirtualItems(),
        totalSize = rowVirtualizer.getTotalSize(),
        { focusFirstRow, focusRow, registerRowElement, setActiveRow } =
          useShowcasePickerRowFocus({
            activeNoteIdRef: activeNoteIdReference,
            addedIds,
            listRef,
            resetKey,
            rowVirtualizer,
            visible,
          }),
        { handleListKeyDown } = useShowcasePickerListKeys({
          activeNoteIdRef: activeNoteIdReference,
          addedIds,
          filterBarRef,
          focusRow,
          listRef,
          setActiveRow,
          visible,
        }),
        {
          hideThumbPreview,
          registerThumbElement,
          showThumbPreview,
          thumbPreview,
        } = useShowcasePickerThumbPreview({ listRef });

      // `jsdom` (and the first paint before the scroll element is measured) yields
      // No virtual rows; fall back to the plain list so the notes are still
      // Visible and selectable. A measured browser always takes the virtual path.
      return {
        focusFirstRow,
        handleListKeyDown,
        hideThumbPreview,
        registerRowElement,
        registerThumbElement,
        rowVirtualizer,
        scrollbarWidth,
        setActiveRow,
        showThumbPreview,
        thumbPreview,
        totalSize,
        useVirtualList: virtualRows.length > 0,
        virtualRows,
      };
    }
  };

interface ThumbPreview {
  readonly noteId: number;
  readonly offsetY: number;
}

export default useShowcasePickerList;
