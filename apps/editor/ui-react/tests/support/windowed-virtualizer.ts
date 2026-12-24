import { useEffect, useEffectEvent, useMemo, useReducer } from "react";

interface WindowBoundsOptions {
  readonly count: number;
  readonly overscan: number;
  readonly revision: number;
  readonly rowHeight: number;
  readonly scroller: LockedElement | undefined;
  readonly scrollTop: number;
  readonly viewportHeight: number;
}

interface WindowedVirtualizerConfig {
  readonly fixedOverscan: number;
  readonly fixedRowHeight: number;
  readonly viewportHeight: number;
}

interface WindowResourceMetrics {
  readonly height: number;
  readonly revision: number;
  readonly scrollTop: number;
}

interface VirtualizerResources {
  readonly api: VirtualizerApi;
  readonly forceRender: () => void;
  readonly state: VirtualizerState;
}

// Every call to the mocked hook is one Table screen commit. Budget tests reset
// This before an interaction to prove a scroll tick commits once.
const virtualizerStats: {
    renders: number;
    measureElementCalls: number;
  } = { measureElementCalls: 0, renders: 0 },
  /*
   * A virtualizer stand-in that renders only the rows inside a real window and
   * re-renders on the scroller's `scroll` event, like @tanstack/react-virtual.
   * Budget tests replace the app mock so windowing and row renders are visible.
   */
  DEFAULT_VIEWPORT_HEIGHT = 600,
  DEFAULT_ROW_HEIGHT = 45,
  DEFAULT_OVERSCAN = 5,
  resolveViewportHeight = function resolveViewportHeight(
    scroller: LockedElement | undefined,
    fallback: number,
  ): number {
    const measuredHeight = scroller?.clientHeight;
    if (measuredHeight !== undefined && measuredHeight !== 0) {
      return measuredHeight;
    }
    return fallback;
  },
  visibleRowRange = function visibleRowRange(
    scrollTop: number,
    height: number,
    rowHeight: number,
  ): { readonly first: number; readonly last: number } {
    const first = Math.floor(scrollTop / rowHeight),
      last = Math.ceil((scrollTop + height) / rowHeight) - 1;
    return { first, last };
  },
  windowBounds = function windowBounds({
    count,
    overscan,
    rowHeight,
    scrollTop,
    viewportHeight,
  }: WindowBoundsOptions): { start: number; end: number } {
    const { first, last } = visibleRowRange(
      scrollTop,
      viewportHeight,
      rowHeight,
    );
    return {
      end: Math.min(count - 1, last + overscan),
      start: Math.max(0, first - overscan),
    };
  },
  subscribeToScroll = function subscribeToScroll(
    element: LockedElement | undefined,
    onScroll: () => void,
  ): () => void {
    element?.addEventListener("scroll", onScroll);
    return (): void => {
      element?.removeEventListener("scroll", onScroll);
    };
  },
  // The scroller mounts only once the notes load, so re-attach when the list
  // Size changes; the ref is read inside the effect.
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
      const element = readScrollElement(),
        onScroll = (): void => {
          rerender();
        };
      return subscribeToScroll(element, onScroll);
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
  recordVirtualizerRender = function recordVirtualizerRender(): void {
    virtualizerStats.renders += 1;
  },
  measureVirtualizerElement = function measureVirtualizerElement(): void {
    virtualizerStats.measureElementCalls += 1;
  },
  scrollToIndexInState = function scrollToIndexInState(
    state: VirtualizerState,
    index: number,
  ): void {
    if (state.scroller) {
      Reflect.set(state.scroller, "scrollTop", index * state.rowHeight);
    }
  },
  scrollToOffsetInState = function scrollToOffsetInState(
    state: VirtualizerState,
    offset: number,
  ): void {
    if (state.scroller) {
      Reflect.set(state.scroller, "scrollTop", offset);
    }
  },
  createWindowState = function createWindowState(
    options: WindowBoundsOptions,
  ): VirtualizerState {
    const virtualItems = buildWindowedVirtualItems(
        windowBounds(options),
        options.rowHeight,
      ),
      { count, revision, rowHeight, scroller } = options;
    return { count, revision, rowHeight, scroller, virtualItems };
  },
  createVirtualizerHandle = function createVirtualizerHandle(
    state: VirtualizerState,
    api: VirtualizerApi,
  ): VirtualizerApi {
    return {
      getTotalSize: () => state.count * state.rowHeight,
      getVirtualItems: () => state.virtualItems,
      measureElement: api.measureElement,
      scrollToIndex: api.scrollToIndex,
      scrollToOffset: api.scrollToOffset,
    };
  },
  createVirtualizerApi = function createVirtualizerApi(
    state: VirtualizerState,
  ): VirtualizerApi {
    return {
      getTotalSize: (): number => state.count * state.rowHeight,
      getVirtualItems: (): readonly WindowedVirtualItem[] => state.virtualItems,
      measureElement: measureVirtualizerElement,
      scrollToIndex: (index: number): void => {
        scrollToIndexInState(state, index);
      },
      scrollToOffset: (offset: number): void => {
        scrollToOffsetInState(state, offset);
      },
    };
  },
  buildWindowOptions = function buildWindowOptions(
    options: WindowedVirtualizerOptions,
    config: WindowedVirtualizerConfig,
    metrics: WindowResourceMetrics,
  ): WindowBoundsOptions {
    return {
      count: options.count,
      overscan: options.overscan ?? config.fixedOverscan,
      revision: metrics.revision,
      rowHeight: options.estimateSize?.() ?? config.fixedRowHeight,
      scrollTop: metrics.scrollTop,
      scroller: options.getScrollElement?.() ?? undefined,
      viewportHeight: metrics.height,
    };
  },
  makeResources = function makeResources(
    options: WindowedVirtualizerOptions,
    config: WindowedVirtualizerConfig,
    metrics: WindowResourceMetrics,
  ): {
    readonly api: VirtualizerApi;
    readonly state: VirtualizerState;
  } {
    const state = createWindowState(
      buildWindowOptions(options, config, metrics),
    );
    return { api: createVirtualizerApi(state), state };
  },
  useVirtualizerResources = function useVirtualizerResources(
    options: WindowedVirtualizerOptions,
    config: WindowedVirtualizerConfig,
  ): VirtualizerResources {
    const [revision, forceRender] = useReducer((value: number) => value + 1, 0),
      scroller = options.getScrollElement?.() ?? undefined,
      scrollTop = scroller?.scrollTop ?? 0,
      height = resolveViewportHeight(scroller, config.viewportHeight),
      resources = useMemo(
        () => makeResources(options, config, { height, revision, scrollTop }),
        [config, height, options, revision, scrollTop],
      );
    return { ...resources, forceRender };
  },
  useConfiguredVirtualizer = function useConfiguredVirtualizer(
    options: WindowedVirtualizerOptions,
    config: WindowedVirtualizerConfig,
  ): VirtualizerApi {
    const { api, forceRender, state } = useVirtualizerResources(
      options,
      config,
    );
    recordVirtualizerRender();
    useWindowedScrollSync(options.getScrollElement, options.count, forceRender);
    return createVirtualizerHandle(state, api);
  },
  // The React Compiler memoizes method calls on a stable object identity, so
  // Return a fresh handle when the window changes; otherwise getVirtualItems
  // Stays frozen at its first result.
  makeWindowedVirtualizer = function makeWindowedVirtualizer({
    viewportHeight = DEFAULT_VIEWPORT_HEIGHT,
    rowHeight: fixedRowHeight = DEFAULT_ROW_HEIGHT,
    overscan: fixedOverscan = DEFAULT_OVERSCAN,
  }: MakeWindowedVirtualizerOptions = {}) {
    const config = { fixedOverscan, fixedRowHeight, viewportHeight };
    return function useWindowedVirtualizer(
      options: WindowedVirtualizerOptions,
    ): VirtualizerApi {
      return useConfiguredVirtualizer(options, config);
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
  readonly revision: number;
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
