import { useEffect, useEffectEvent, useReducer, useRef } from "react";

// Every call to the mocked hook is one Table screen commit. Budget tests reset
// this before an interaction to prove a scroll tick commits once.
export const virtualizerStats: {
  renders: number;
  measureElementCalls: number;
} = { renders: 0, measureElementCalls: 0 };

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
  scroller: Element | null;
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
  getScrollElement?: () => Element | null;
  overscan?: number;
}

interface MakeWindowedVirtualizerOptions {
  overscan?: number;
  rowHeight?: number;
  viewportHeight?: number;
}

function windowBounds(
  scroller: Element | null,
  count: number,
  rowHeight: number,
  overscan: number,
  viewportHeight: number,
): { start: number; end: number } {
  const scrollTop = scroller?.scrollTop ?? 0;
  const height = scroller?.clientHeight || viewportHeight;
  const first = Math.floor(scrollTop / rowHeight);
  const last = Math.ceil((scrollTop + height) / rowHeight) - 1;

  return {
    start: Math.max(0, first - overscan),
    end: Math.min(count - 1, last + overscan),
  };
}

// A virtualizer stand-in that renders only the rows inside a real window and
// re-renders on the scroller's `scroll` event, like @tanstack/react-virtual.
// The suite's older mock renders every note, which hides both the row-render
// budget and the windowing under test.
//
// Usage:
//   vi.mock("../lib/useVirtualizer", async () => {
//     const { makeWindowedVirtualizer } = await import("../test/windowedVirtualizer");
//     return { useVirtualizer: makeWindowedVirtualizer({ rowHeight: 45 }) };
//   });
const DEFAULT_VIEWPORT_HEIGHT = 600;
const DEFAULT_ROW_HEIGHT = 45;
const DEFAULT_OVERSCAN = 5;

export function makeWindowedVirtualizer({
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
    const [, forceRender] = useReducer((value: number) => value + 1, 0);
    const stateRef = useRef<VirtualizerState | null>(null);
    const apiRef = useRef<VirtualizerApi | null>(null);
    const scroller = getScrollElement?.() ?? null;
    const rowHeight = estimateSize?.() ?? fixedRowHeight;
    const overscanRows = overscan ?? fixedOverscan;

    virtualizerStats.renders += 1;

    const readScrollElement = useEffectEvent(
      () => getScrollElement?.() ?? null,
    );
    useEffect(() => {
      // The ref is attached after the first render, so read the element here
      // rather than trusting the render-time snapshot.
      const element = readScrollElement();

      if (!element) {
        return;
      }

      const onScroll = (): void => forceRender();
      element.addEventListener("scroll", onScroll);
      return () => element.removeEventListener("scroll", onScroll);
      // The scroller mounts only once the notes load, so re-attach when the
      // list size changes; the ref is read inside the effect.
    }, [count]);

    const { start, end } = windowBounds(
      scroller,
      count,
      rowHeight,
      overscanRows,
      viewportHeight,
    );
    const virtualItems: WindowedVirtualItem[] = [];

    for (let index = start; index <= end; index += 1) {
      virtualItems.push({
        index,
        key: index,
        size: rowHeight,
        start: index * rowHeight,
        end: (index + 1) * rowHeight,
      });
    }

    const state = {
      count,
      rowHeight,
      scroller,
      virtualItems,
    };
    stateRef.current = state;

    // The React Compiler memoizes method calls on a stable object identity, so
    // return a fresh handle when the window changes; otherwise getVirtualItems
    // stays frozen at its first result.
    if (!apiRef.current) {
      apiRef.current = {
        getVirtualItems: () => stateRef.current?.virtualItems ?? [],
        getTotalSize: () =>
          stateRef.current
            ? stateRef.current.count * stateRef.current.rowHeight
            : 0,
        measureElement: () => {
          virtualizerStats.measureElementCalls += 1;
        },
        scrollToIndex: (index: number) => {
          const current = stateRef.current;

          if (current?.scroller) {
            current.scroller.scrollTop = index * current.rowHeight;
          }
        },
        scrollToOffset: (offset: number) => {
          const element = stateRef.current?.scroller;

          if (element) {
            element.scrollTop = offset;
          }
        },
      };
    }

    return {
      getVirtualItems: () => state.virtualItems,
      getTotalSize: () => state.count * state.rowHeight,
      measureElement: apiRef.current.measureElement,
      scrollToIndex: apiRef.current.scrollToIndex,
      scrollToOffset: apiRef.current.scrollToOffset,
    };
  };
}
