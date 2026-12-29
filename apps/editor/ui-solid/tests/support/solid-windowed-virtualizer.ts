/* oxlint-disable eslint/max-lines-per-function, eslint/no-magic-numbers, eslint/one-var, typescript/prefer-readonly-parameter-types, unicorn-js/prefer-early-return -- Windowed virtualizer stand-in mirrors the React budget harness with reactive window bounds and scroll sync. */
import { createEffect, createMemo, createSignal, untrack } from "solid-js";

interface WindowedVirtualizerOptions {
  readonly count: number;
  readonly estimateSize?: () => number;
  readonly getScrollElement?: () => LockedElement | undefined;
  readonly overscan?: number;
}

interface WindowedVirtualItem {
  readonly end: number;
  readonly index: number;
  readonly key: number;
  readonly size: number;
  readonly start: number;
}

interface WindowedVirtualizerHandle {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => readonly WindowedVirtualItem[];
  readonly measureElement: (node: unknown) => void;
  readonly options: Readonly<WindowedVirtualizerOptions>;
  readonly renderVersion: () => number;
  readonly scrollToIndex: (index: number, options?: unknown) => void;
  readonly scrollToOffset: (offset: number, options?: unknown) => void;
}

interface WindowedVirtualizerConfig {
  readonly overscan: number;
  readonly rowHeight: number;
  readonly viewportHeight: number;
}

const DEFAULT_CONFIG: Readonly<WindowedVirtualizerConfig> = {
    overscan: 5,
    rowHeight: 45,
    viewportHeight: 600,
  },
  virtualizerStats = {
    measureElementCalls: 0,
    renders: 0,
    windowUpdates: 0,
  },
  resolveHeight = function resolveHeight(
    scroller: LockedElement | undefined,
    fallback: number,
  ): number {
    const measured = scroller?.clientHeight;
    if (measured !== undefined && measured !== 0) {
      return measured;
    }
    return fallback;
  },
  makeWindowedVirtualizer = function makeWindowedVirtualizer(
    partialConfig: Readonly<Partial<WindowedVirtualizerConfig>> = {},
  ): (
    options: () => Readonly<WindowedVirtualizerOptions>,
  ) => WindowedVirtualizerHandle {
    const config: WindowedVirtualizerConfig = {
      ...DEFAULT_CONFIG,
      ...partialConfig,
    };
    return function useWindowedVirtualizer(
      options: () => Readonly<WindowedVirtualizerOptions>,
    ): WindowedVirtualizerHandle {
      const initialScroller = untrack((): LockedElement | undefined =>
          options().getScrollElement?.(),
        ),
        [scrollTop, setScrollTop] = createSignal(
          initialScroller?.scrollTop ?? 0,
        ),
        [viewportHeight, setViewportHeight] = createSignal(
          resolveHeight(initialScroller, config.viewportHeight),
        );
      createEffect(
        (): LockedElement | undefined =>
          options().getScrollElement?.() ?? undefined,
        (scroller): (() => void) | undefined => {
          if (!scroller) {
            return undefined;
          }
          const sync = function sync(): void {
            setScrollTop(scroller.scrollTop);
            setViewportHeight(resolveHeight(scroller, config.viewportHeight));
          };
          sync();
          scroller.addEventListener("scroll", sync);
          return (): void => {
            scroller.removeEventListener("scroll", sync);
          };
        },
      );
      const rowHeight = function rowHeight(): number {
          return Math.max(1, options().estimateSize?.() ?? config.rowHeight);
        },
        count = function count(): number {
          return Math.max(0, options().count);
        },
        totalSize = createMemo((): number => count() * rowHeight()),
        virtualItems = createMemo<readonly WindowedVirtualItem[]>(
          (): readonly WindowedVirtualItem[] => {
            const size = rowHeight(),
              total = count(),
              top = scrollTop(),
              height = viewportHeight(),
              overscan = options().overscan ?? config.overscan,
              first = Math.floor(top / size),
              last = Math.ceil((top + height) / size) - 1,
              start = Math.max(0, first - overscan),
              end = Math.min(total - 1, last + overscan),
              items: WindowedVirtualItem[] = [];
            for (let index = start; index <= end; index += 1) {
              items.push({
                end: (index + 1) * size,
                index,
                key: index,
                size,
                start: index * size,
              });
            }
            virtualizerStats.windowUpdates += 1;
            virtualizerStats.renders += 1;
            return items;
          },
        );
      return {
        getTotalSize: (): number => untrack((): number => totalSize()),
        getVirtualItems: (): readonly WindowedVirtualItem[] => virtualItems(),
        measureElement: (): void => {
          virtualizerStats.measureElementCalls += 1;
        },
        get options(): Readonly<WindowedVirtualizerOptions> {
          return untrack((): Readonly<WindowedVirtualizerOptions> => options());
        },
        renderVersion: (): number => virtualizerStats.windowUpdates,
        scrollToIndex: (index: number): void => {
          untrack((): void => {
            const scroller = options().getScrollElement?.(),
              offset = index * rowHeight();
            if (scroller) {
              Reflect.set(scroller, "scrollTop", offset);
              setScrollTop(offset);
            }
          });
        },
        scrollToOffset: (offset: number): void => {
          untrack((): void => {
            const scroller = options().getScrollElement?.();
            if (scroller) {
              Reflect.set(scroller, "scrollTop", offset);
              setScrollTop(offset);
            }
          });
        },
      };
    };
  },
  solidWindowedVirtualizerModule = {
    makeWindowedVirtualizer,
    stats: virtualizerStats,
  };

export default solidWindowedVirtualizerModule;
