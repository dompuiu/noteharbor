import { useEffect, useEffectEvent, useReducer, useRef } from "react";

// Every call to the mocked hook is one Table screen commit. Budget tests reset
// This before an interaction to prove a scroll tick commits once.
const virtualizerStats: {
    renders: number;
    measureElementCalls: number;
  } = { measureElementCalls: 0, renders: 0 },
  /*
   * A virtualizer stand-in that renders only the rows inside a real window and
   * re-renders on the scroller's `scroll` event, like @tanstack/react-virtual.
   * The suite's older mock renders every note, which hides both the row-render
   * budget and the windowing under test.
   *
   * Usage:
   *   vi.mock("../../src/lib/use-virtualizer", async () => {
   *     const {
   *       default: { makeWindowedVirtualizer },
   *     } = await import("../support/windowed-virtualizer");
   *     return { default: makeWindowedVirtualizer({ rowHeight: 45 }) };
   *   });
   */
  DEFAULT_VIEWPORT_HEIGHT = 600,
  DEFAULT_ROW_HEIGHT = 45,
  DEFAULT_OVERSCAN = 5,
  windowBounds = function windowBounds({
    count,
    overscan,
    rowHeight,
    scroller,
    viewportHeight,
  }: {
    count: number;
    overscan: number;
    rowHeight: number;
    scroller: Element | undefined;
    viewportHeight: number;
  }): { start: number; end: number } {
    const scrollTop = scroller?.scrollTop ?? 0,
      height = scroller?.clientHeight || viewportHeight,
      first = Math.floor(scrollTop / rowHeight),
      last = Math.ceil((scrollTop + height) / rowHeight) - 1;

    return {
      end: Math.min(count - 1, last + overscan),
      start: Math.max(0, first - overscan),
    };
  },
  useWindowedScrollSync = function useWindowedScrollSync(
    getScrollElement: WindowedVirtualizerOptions["getScrollElement"],
    count: number,
    forceRender: () => void,
  ): void {
    const readScrollElement = useEffectEvent(
        () => getScrollElement?.() ?? undefined,
      ),
      rerender = useEffectEvent(() => forceRender());

    useEffect(() => {
      // The ref is attached after the first render, so read the element here
      // Rather than trusting the render-time snapshot.
      const element = readScrollElement();

      if (!element) {
        return;
      }

      {
        const onScroll = (): void => rerender();

        element.addEventListener("scroll", onScroll);
        return () => element.removeEventListener("scroll", onScroll);
      }
      // The scroller mounts only once the notes load, so re-attach when the
      // List size changes; the ref is read inside the effect.
    }, [count]);
  },
  buildWindowedVirtualItems = function buildWindowedVirtualItems(
    bounds: { start: number; end: number },
    rowHeight: number,
  ): WindowedVirtualItem[] {
    const virtualItems: WindowedVirtualItem[] = [];

    for (let index = bounds.start; index <= bounds.end; index += 1) {
      virtualItems.push({
        end: (index + 1) * rowHeight,
        index,
        key: index,
        size: rowHeight,
        start: index * rowHeight,
      });
    }

    return virtualItems;
  },
  resolveVirtualizerApi = function resolveVirtualizerApi(
    apiReference: { current: VirtualizerApi | undefined },
    stateReference: { current: VirtualizerState | undefined },
  ): VirtualizerApi {
    if (!apiReference.current) {
      apiReference.current = {
        getTotalSize: () => {
          if (stateReference.current) {
            return (
              stateReference.current.count * stateReference.current.rowHeight
            );
          }
          return 0;
        },
        getVirtualItems: () => stateReference.current?.virtualItems ?? [],
        measureElement: () => {
          virtualizerStats.measureElementCalls += 1;
        },
        scrollToIndex: (index: number) => {
          const current = stateReference.current;

          if (current?.scroller) {
            current.scroller.scrollTop = index * current.rowHeight;
          }
        },
        scrollToOffset: (offset: number) => {
          const element = stateReference.current?.scroller;

          if (element) {
            element.scrollTop = offset;
          }
        },
      };
    }

    return apiReference.current;
  },
  makeWindowedVirtualizer = function makeWindowedVirtualizer({
    viewportHeight = DEFAULT_VIEWPORT_HEIGHT,
    rowHeight: fixedRowHeight = DEFAULT_ROW_HEIGHT,
    overscan: fixedOverscan = DEFAULT_OVERSCAN,
  }: MakeWindowedVirtualizerOptions = {}) {
    return function useWindowedVirtualizer({
      count,
      estimateSize,
      getScrollElement,
      overscan,
    }: WindowedVirtualizerOptions): VirtualizerApi {
      const [, forceRender] = useReducer((value: number) => value + 1, 0),
        stateReference = useRef<VirtualizerState | undefined>(undefined),
        apiReference = useRef<VirtualizerApi | undefined>(undefined),
        scroller = getScrollElement?.() ?? undefined,
        rowHeight = estimateSize?.() ?? fixedRowHeight,
        overscanRows = overscan ?? fixedOverscan,
        virtualItems = buildWindowedVirtualItems(
          windowBounds({
            count,
            overscan: overscanRows,
            rowHeight,
            scroller,
            viewportHeight,
          }),
          rowHeight,
        ),
        state = {
          count,
          rowHeight,
          scroller,
          virtualItems,
        },
        api = resolveVirtualizerApi(apiReference, stateReference);

      virtualizerStats.renders += 1;
      useWindowedScrollSync(getScrollElement, count, forceRender);
      stateReference.current = state;

      // The React Compiler memoizes method calls on a stable object identity, so
      // Return a fresh handle when the window changes; otherwise getVirtualItems
      // Stays frozen at its first result.
      return {
        getTotalSize: () => state.count * state.rowHeight,
        getVirtualItems: () => state.virtualItems,
        measureElement: api.measureElement,
        scrollToIndex: api.scrollToIndex,
        scrollToOffset: api.scrollToOffset,
      };
    };
  },
  windowedVirtualizerModule = {
    makeWindowedVirtualizer,
    virtualizerStats,
  };

interface WindowedVirtualItem {
  index: number;
  key: number;
  size: number;
  start: number;
  end: number;
}

interface VirtualizerState {
  count: number;
  rowHeight: number;
  scroller: Element | undefined;
  virtualItems: WindowedVirtualItem[];
}

interface VirtualizerApi {
  getVirtualItems: () => WindowedVirtualItem[];
  getTotalSize: () => number;
  measureElement: () => void;
  scrollToIndex: (index: number) => void;
  scrollToOffset: (offset: number) => void;
}

interface WindowedVirtualizerOptions {
  count: number;
  estimateSize?: () => number;
  getScrollElement?: () => Element | undefined;
  overscan?: number;
}

interface MakeWindowedVirtualizerOptions {
  overscan?: number;
  rowHeight?: number;
  viewportHeight?: number;
}

export default windowedVirtualizerModule;
