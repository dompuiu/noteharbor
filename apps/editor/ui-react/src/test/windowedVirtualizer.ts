import { useEffect, useReducer, useRef } from "react";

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
//   vi.mock("@tanstack/react-virtual", async () => {
//     const { makeWindowedVirtualizer } = await import("../test/windowedVirtualizer");
//     return { useVirtualizer: makeWindowedVirtualizer({ rowHeight: 45 }) };
//   });
export function makeWindowedVirtualizer({
  viewportHeight = 600,
  rowHeight: fixedRowHeight = 45,
  overscan: fixedOverscan = 5,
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

    useEffect(() => {
      // The ref is attached after the first render, so read the element here
      // rather than trusting the render-time snapshot.
      const element = getScrollElement?.();

      if (!element) {
        return undefined;
      }

      const onScroll = (): void => forceRender();
      element.addEventListener("scroll", onScroll);
      return () => element.removeEventListener("scroll", onScroll);
      // The scroller mounts only once the notes load, so re-attach when the
      // list size changes; the ref is read inside the effect.
      // eslint-disable-next-line react-hooks/exhaustive-deps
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

    stateRef.current = {
      count,
      rowHeight,
      scroller,
      virtualItems,
    };

    // The real virtualizer keeps one instance for the life of the screen.
    // Returning a fresh object each render would re-run the table's
    // `scrollToOffset(0)` effect on every commit and reset test scrolling.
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
          const state = stateRef.current;
          const element = state?.scroller;

          if (element && state) {
            element.scrollTop = index * state.rowHeight;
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

    return apiRef.current;
  };
}
