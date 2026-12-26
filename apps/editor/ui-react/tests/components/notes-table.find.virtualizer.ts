import { vi } from "vitest";

interface VirtualItem {
  readonly end: number;
  readonly index: number;
  readonly key: number;
  readonly size: number;
  readonly start: number;
}

interface Virtualizer {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => readonly VirtualItem[];
  readonly measureElement: () => void;
  readonly scrollToIndex: (
    index: number,
    options?: { readonly align?: string },
  ) => void;
  readonly scrollToOffset: () => void;
}

const ROW_HEIGHT = 43,
  virtualizerCalls: {
    scrollToIndex: (
      index: number,
      options?: { readonly align?: string },
    ) => void;
    windowed: number[] | undefined;
  } = {
    scrollToIndex:
      vi.fn<(index: number, options?: { readonly align?: string }) => void>(),
    windowed: undefined,
  },
  virtualItemsFor = function virtualItemsFor(
    count: number,
  ): readonly VirtualItem[] {
    const indices =
        virtualizerCalls.windowed ??
        Array.from({ length: count }, (_, index) => index),
      returnValue = indices
        .filter((index) => index < count)
        .map((index): VirtualItem => {
          const item = {
            end: (index + 1) * ROW_HEIGHT,
            index,
            key: index,
            size: ROW_HEIGHT,
            start: index * ROW_HEIGHT,
          };
          return item;
        });
    return returnValue;
  },
  useVirtualizer = function useVirtualizer({
    count,
  }: {
    readonly count: number;
  }): Virtualizer {
    const returnValue = {
      getTotalSize: (): number => count * ROW_HEIGHT,
      getVirtualItems: (): readonly VirtualItem[] => virtualItemsFor(count),
      measureElement: (): void => undefined,
      scrollToIndex: (
        index: number,
        options?: { readonly align?: string },
      ): void => {
        virtualizerCalls.scrollToIndex(index, options);
      },
      scrollToOffset: (): void => undefined,
    };
    return returnValue;
  },
  virtualizerModule = {
    default: useVirtualizer,
    virtualizerCalls,
  };

export default virtualizerModule;
