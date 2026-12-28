/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Virtualizer test stand-in mirrors the TanStack handle for jsdom table suites. */
import { createMemo } from "solid-js";
import { vi } from "vitest";

interface VirtualizerOptions {
  readonly count: number;
  readonly estimateSize?: () => number;
  readonly getScrollElement?: () => LockedElement | undefined;
  readonly overscan?: number;
}

interface VirtualizerItem {
  readonly end: number;
  readonly index: number;
  readonly key: number;
  readonly size: number;
  readonly start: number;
}

interface SolidVirtualizerHandle {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => readonly VirtualizerItem[];
  readonly measureElement: (node: unknown) => void;
  readonly options: Readonly<VirtualizerOptions>;
  readonly renderVersion: () => number;
  readonly scrollToIndex: (index: number, options?: unknown) => void;
  readonly scrollToOffset: (offset: number, options?: unknown) => void;
}

const DEFAULT_ROW_HEIGHT = 45,
  calls = {
    measureElement: vi.fn<(node: unknown) => void>(),
    scrollToIndex: vi.fn<(index: number, options?: unknown) => void>(),
    scrollToOffset: vi.fn<(offset: number, options?: unknown) => void>(),
    windowed: undefined as readonly number[] | undefined,
  },
  useSolidVirtualizer = function useSolidVirtualizer(
    optionsAccessor: () => Readonly<VirtualizerOptions>,
  ): SolidVirtualizerHandle {
    const items = createMemo<readonly VirtualizerItem[]>(() => {
        const options = optionsAccessor(),
          size = Math.max(1, options.estimateSize?.() ?? DEFAULT_ROW_HEIGHT),
          count = Math.max(0, options.count),
          indices =
            calls.windowed ??
            Array.from({ length: count }, (_, index) => index);
        return indices
          .filter((index) => index < count)
          .map((index) => {
            const start = index * size;
            return {
              end: (index + 1) * size,
              index,
              key: index,
              size,
              start,
            };
          });
      }),
      totalSize = createMemo((): number => {
        const count = Math.max(0, optionsAccessor().count),
          rowHeight = Math.max(
            1,
            optionsAccessor().estimateSize?.() ?? DEFAULT_ROW_HEIGHT,
          );
        return count * rowHeight;
      });
    return {
      getTotalSize: (): number => totalSize(),
      getVirtualItems: (): readonly VirtualizerItem[] => items(),
      measureElement: (node: unknown): void => {
        calls.measureElement(node);
      },
      get options(): Readonly<VirtualizerOptions> {
        return optionsAccessor();
      },
      renderVersion: (): number => 0,
      scrollToIndex: (index: number, options?: unknown): void => {
        calls.scrollToIndex(index, options);
      },
      scrollToOffset: (offset: number, options?: unknown): void => {
        calls.scrollToOffset(offset, options);
      },
    };
  },
  solidVirtualizerModule = { calls, default: useSolidVirtualizer };

export default solidVirtualizerModule;
