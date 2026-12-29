/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/sort-keys, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/no-adjacent-block-comments -- The showcase-picker-list-model module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import {
  type Accessor,
  type Setter,
  createEffect,
  createSignal,
} from "solid-js";
import type DomainTypes from "../types/domain";
import type { ScrollToOptions } from "@tanstack/virtual-core";
import domTypeGuards from "./dom-guards";
import showcasePickerListHelpersModule from "./showcase-picker-list-helpers";
import useShowcasePickerListKeys from "./use-showcase-picker-list-keys";
import useShowcasePickerRowFocus from "./showcase-picker-row-focus-model";
import useShowcasePickerThumbPreview from "./use-showcase-picker-thumb-preview";
import useVirtualizer from "./use-virtualizer";

type VirtualizerMeasureElement<Item extends Element = Element> = (
  /* jscpd:ignore-start */
  nodeSolid: Item | null,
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
  readonly renderVersion: () => number;
  /* jscpd:ignore-end */
  readonly scrollToIndex: (
    indexSolid: number,
    optionsSolid?: Readonly<ScrollToOptions>,
  ) => void;
  readonly scrollToOffset: (
    toOffsetSolid: number,
    /* jscpd:ignore-start */
    optionsSolid?: Readonly<ScrollToOptions>,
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
    /* jscpd:ignore-end */
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly hideThumbPreview: (noteIdSolid: number) => void;
  readonly registerRowElement: (
    noteIdSolid: number,
    elementSolid?: LockedHTMLDivElement | null,
  ) => void;
  readonly registerThumbElement: (
    noteIdSolid: number,
    elementSolid?: LockedHTMLElement | null,
  ) => void;
  readonly rowVirtualizer: PickerListVirtualizer;
  readonly scrollbarWidth: number;
  readonly setActiveRow: (noteIdSolid: number | undefined) => void;
  readonly showThumbPreview: (noteIdSolid: number) => void;
  readonly thumbPreview: PickerListThumbPreview | undefined;
  readonly totalSize: number;
  readonly useVirtualList: boolean;
  readonly virtualRows: readonly PickerVirtualRow[];
}

const { ROW_ESTIMATE: ROW_ESTIMATESolid } = showcasePickerListHelpersModule,
  measureListScrollbarWidthSolid = function measureListScrollbarWidthSolid(
    listSolid: LockedHTMLDivElement,
    setScrollbarWidthSolid: Setter<number>,
  ): void {
    const widthSolid = Math.max(
      0,
      listSolid.offsetWidth - listSolid.clientWidth,
    );
    setScrollbarWidthSolid((currentSolid) => {
      if (currentSolid === widthSolid) {
        return currentSolid;
      }
      return widthSolid;
    });
  },
  startScrollbarObservationSolid = function startScrollbarObservationSolid(
    listSolid: LockedHTMLDivElement,
    setScrollbarWidthSolid: Setter<number>,
  ): (() => void) | undefined {
    const measureSolid = function measureSolid(): void {
      measureListScrollbarWidthSolid(listSolid, setScrollbarWidthSolid);
    };
    measureSolid();
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    {
      const observerSolid = new ResizeObserver(measureSolid);
      observerSolid.observe(domTypeGuards.requireElement(listSolid));
      return (): void => {
        observerSolid.disconnect();
      };
    }
  },
  // The header sits outside the scrolling list, so it has to reserve the same
  // Scrollbar gutter the rows lose. Measuring it keeps every column on the
  // Row's own x position whether or not the list overflows.
  usePickerScrollbarWidthSolid = function usePickerScrollbarWidthSolid(
    listReferenceSolid: LockedReferenceObject<LockedHTMLDivElement | null>,
    visibleLengthSolid: Accessor<number>,
  ): Accessor<number> {
    const [scrollbarWidthSolid, setScrollbarWidthSolid] =
      createSignal<number>(0);
    createEffect(
      () => ({
        listReferenceSolid,
        lengthSolid: visibleLengthSolid(),
      }),
      (stateSolid): (() => void) | undefined => {
        const listSolid = stateSolid.listReferenceSolid.current;
        if (!listSolid) {
          return undefined;
        }
        return startScrollbarObservationSolid(
          listSolid,
          setScrollbarWidthSolid,
        );
      },
    );
    return scrollbarWidthSolid;
  },
  resolvePickerScrollElementSolid = function resolvePickerScrollElementSolid(
    listReferenceSolid: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): Element | null {
    const elementSolid = listReferenceSolid.current;
    if (!elementSolid) {
      return document.documentElement.parentElement;
    }
    return domTypeGuards.requireElement(elementSolid);
  },
  usePickerListVirtualizerSolid = function usePickerListVirtualizerSolid(
    listReferenceSolid: LockedReferenceObject<LockedHTMLDivElement | null>,
    visibleSolid: Accessor<readonly DomainTypes.Note[]>,
  ): PickerListVirtualizerState {
    const activeNoteIdReference: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      rowVirtualizer = useVirtualizer<Element, Element>(() => ({
        count: visibleSolid().length,
        estimateSize: (): number => ROW_ESTIMATESolid,
        getScrollElement: (): Element | null =>
          resolvePickerScrollElementSolid(listReferenceSolid),
        overscan: 10,
      }));
    return {
      activeNoteIdReference,
      rowVirtualizer,
      get totalSize(): number {
        return rowVirtualizer.getTotalSize();
      },
      get virtualRows(): readonly PickerVirtualRow[] {
        return rowVirtualizer.getVirtualItems();
      },
    };
  },
  usePickerRowFocusControllerSolid = function usePickerRowFocusControllerSolid(
    optionsSolid: UseShowcasePickerListOptions,
    activeNoteIdReference: LockedReferenceObject<number | undefined>,
    rowVirtualizer: PickerListVirtualizer,
  ): ReturnType<typeof useShowcasePickerRowFocus> {
    return useShowcasePickerRowFocus({
      activeNoteIdRef: activeNoteIdReference,
      get addedIds(): Readonly<Set<number>> {
        return optionsSolid.addedIds;
      },
      listRef: optionsSolid.listRef,
      get resetKey(): string {
        return optionsSolid.resetKey;
      },
      rowVirtualizer,
      get visible(): readonly DomainTypes.Note[] {
        return optionsSolid.visible;
      },
    });
  },
  usePickerListKeysControllerSolid = function usePickerListKeysControllerSolid(
    optionsSolid: UseShowcasePickerListOptions,
    activeNoteIdReference: LockedReferenceObject<number | undefined>,
    rowFocus: ReturnType<typeof useShowcasePickerRowFocus>,
  ): ReturnType<typeof useShowcasePickerListKeys> {
    return useShowcasePickerListKeys({
      activeNoteIdRef: activeNoteIdReference,
      get addedIds(): Readonly<Set<number>> {
        return optionsSolid.addedIds;
      },
      filterBarRef: optionsSolid.filterBarRef,
      focusRow: rowFocus.focusRow,
      listRef: optionsSolid.listRef,
      setActiveRow: rowFocus.setActiveRow,
      get visible(): readonly DomainTypes.Note[] {
        return optionsSolid.visible;
      },
    });
  },
  buildShowcasePickerListResultSolid =
    function buildShowcasePickerListResultSolid(
      partsSolid: PickerListParts,
    ): ShowcasePickerListResult {
      return {
        focusFirstRow: partsSolid.rowFocus.focusFirstRow,
        handleListKeyDown: partsSolid.keys.handleListKeyDown,
        hideThumbPreview: partsSolid.thumb.hideThumbPreview,
        registerRowElement: partsSolid.rowFocus.registerRowElement,
        registerThumbElement: partsSolid.thumb.registerThumbElement,
        rowVirtualizer: partsSolid.virtualizer.rowVirtualizer,
        get scrollbarWidth(): number {
          return partsSolid.scrollbarWidth;
        },
        setActiveRow: partsSolid.rowFocus.setActiveRow,
        showThumbPreview: partsSolid.thumb.showThumbPreview,
        get thumbPreview(): PickerListThumbPreview | undefined {
          return partsSolid.thumb.thumbPreview;
        },
        get totalSize(): number {
          return partsSolid.virtualizer.totalSize;
        },
        get useVirtualList(): boolean {
          return partsSolid.virtualizer.virtualRows.length > 0;
        },
        get virtualRows(): readonly PickerVirtualRow[] {
          return partsSolid.virtualizer.virtualRows;
        },
      };
    },
  usePickerListScrollStateSolid = function usePickerListScrollStateSolid(
    optionsSolid: UseShowcasePickerListOptions,
  ): {
    readonly scrollbarWidth: number;
    readonly virtualizer: PickerListVirtualizerState;
  } {
    const scrollbarWidthSolid = usePickerScrollbarWidthSolid(
        optionsSolid.listRef,
        (): number => optionsSolid.visible.length,
      ),
      virtualizerSolid = usePickerListVirtualizerSolid(
        optionsSolid.listRef,
        (): readonly DomainTypes.Note[] => optionsSolid.visible,
      );
    return {
      get scrollbarWidth(): number {
        return scrollbarWidthSolid();
      },
      virtualizer: virtualizerSolid,
    };
  },
  usePickerListRowControllersSolid = function usePickerListRowControllersSolid(
    optionsSolid: UseShowcasePickerListOptions,
    activeNoteIdReference: LockedReferenceObject<number | undefined>,
    rowVirtualizer: PickerListVirtualizer,
  ): {
    readonly keys: ReturnType<typeof useShowcasePickerListKeys>;
    readonly rowFocus: ReturnType<typeof useShowcasePickerRowFocus>;
  } {
    const rowFocusSolid = usePickerRowFocusControllerSolid(
        optionsSolid,
        activeNoteIdReference,
        rowVirtualizer,
      ),
      keysSolid = usePickerListKeysControllerSolid(
        optionsSolid,
        activeNoteIdReference,
        rowFocusSolid,
      );
    return { keys: keysSolid, rowFocus: rowFocusSolid };
  },
  // The picker's listbox: virtualization, the row cursor, the keyboard map and
  // The thumbnail preview bubble. The shell owns filtering and selection; this
  // Hook owns what the list paints and where focus lands.
  useShowcasePickerListModelSolid = function useShowcasePickerListModelSolid(
    optionsSolid: UseShowcasePickerListOptions,
  ): ShowcasePickerListResult {
    const scrollStateSolid = usePickerListScrollStateSolid(optionsSolid),
      rowControllersSolid = usePickerListRowControllersSolid(
        optionsSolid,
        scrollStateSolid.virtualizer.activeNoteIdReference,
        scrollStateSolid.virtualizer.rowVirtualizer,
      ),
      thumbSolid = useShowcasePickerThumbPreview({
        listRef: optionsSolid.listRef,
      });
    return buildShowcasePickerListResultSolid({
      keys: rowControllersSolid.keys,
      rowFocus: rowControllersSolid.rowFocus,
      get scrollbarWidth(): number {
        return scrollStateSolid.scrollbarWidth;
      },
      thumb: thumbSolid,
      virtualizer: scrollStateSolid.virtualizer,
    });
  };

export default useShowcasePickerListModelSolid;
