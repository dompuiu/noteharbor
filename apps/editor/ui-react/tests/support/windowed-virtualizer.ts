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
  viewportHeightFor = function viewportHeightFor(
    scroller: LockedElement | undefined,
    fallback: number,
  ): number {
    const measuredHeight = scroller?.clientHeight;
    if (measuredHeight !== undefined && measuredHeight !== 0) {
      return measuredHeight;
    }
    return fallback;
  },
  windowBounds = function windowBounds({
    count,
    overscan,
    rowHeight,
    scroller,
    viewportHeight,
  }: {
    readonly count: number;
    readonly overscan: number;
    readonly rowHeight: number;
    readonly scroller: LockedElement | undefined;
    readonly viewportHeight: number;
  }): { start: number; end: number } {
    const scrollTop = scroller?.scrollTop ?? 0,
      height = viewportHeightFor(scroller, viewportHeight),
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
      rerender = useEffectEvent(() => {
        forceRender();
      });

    useEffect(() => {
      // The ref is attached after the first render, so read the element here
      // Rather than trusting the render-time snapshot.
      const element = readScrollElement(),
        onScroll = (): void => {
          rerender();
        };

      if (element) {
        element.addEventListener("scroll", onScroll);
      }

      return (): void => {
        element?.removeEventListener("scroll", onScroll);
      };
      // The scroller mounts only once the notes load, so re-attach when the
      // List size changes; the ref is read inside the effect.
    }, [count]);
  },
  buildWindowedVirtualItems = function buildWindowedVirtualItems(
    bounds: { readonly start: number; readonly end: number },
    rowHeight: number,
  ): readonly WindowedVirtualItem[] {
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
    apiReference: { readonly current: VirtualizerApi | undefined },
    stateReference: { readonly current: VirtualizerState | undefined },
  ): VirtualizerApi {
    let api = apiReference.current;
    if (!api) {
      api = {
        getTotalSize: (): number => {
          if (stateReference.current) {
            return (
              stateReference.current.count * stateReference.current.rowHeight
            );
          }
          return 0;
        },
        getVirtualItems: (): readonly WindowedVirtualItem[] =>
          stateReference.current?.virtualItems ?? [],
        measureElement: (): void => {
          virtualizerStats.measureElementCalls += 1;
        },
        scrollToIndex: (index: number): void => {
          const current = stateReference.current;

          if (current?.scroller) {
            Reflect.set(
              current.scroller,
              "scrollTop",
              index * current.rowHeight,
            );
          }
        },
        scrollToOffset: (offset: number): void => {
          const element = stateReference.current?.scroller;

          if (element) {
            Reflect.set(element, "scrollTop", offset);
          }
        },
      };
      Reflect.set(apiReference, "current", api);
    }

    return api;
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
  readonly index: number;
  readonly key: number;
  readonly size: number;
  readonly start: number;
  readonly end: number;
}

interface VirtualizerState {
  readonly count: number;
  readonly rowHeight: number;
  readonly scroller: LockedElement | undefined;
  readonly virtualItems: readonly WindowedVirtualItem[];
}

interface VirtualizerApi {
  readonly getVirtualItems: () => readonly WindowedVirtualItem[];
  readonly getTotalSize: () => number;
  readonly measureElement: () => void;
  readonly scrollToIndex: (index: number) => void;
  readonly scrollToOffset: (offset: number) => void;
}

interface WindowedVirtualizerOptions {
  readonly count: number;
  readonly estimateSize?: () => number;
  readonly getScrollElement?: () => LockedElement | undefined;
  readonly overscan?: number;
}

interface MakeWindowedVirtualizerOptions {
  readonly overscan?: number;
  readonly rowHeight?: number;
  readonly viewportHeight?: number;
}

export default windowedVirtualizerModule;
