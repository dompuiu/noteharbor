import {
  type ReactVirtualizerOptions,
  type ScrollToOptions,
  type VirtualItem,
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect,
} from "@tanstack/react-virtual";
import { useEffect, useLayoutEffect, useReducer, useState } from "react";
import { flushSync } from "react-dom";

let useIsomorphicLayoutEffect = useEffect;
if (typeof document !== "undefined") {
  useIsomorphicLayoutEffect = useLayoutEffect;
}

// The React Compiler skips components and hooks that call TanStack Virtual's
// `useVirtualizer()`, because the returned instance has mutable methods. This
// Hook drives the Virtualizer class directly, keeping the same options and
// Lifecycle without exposing the incompatible hook API to the compiler.
// TanStack Virtual's hooks and class both default to their own observers and
// Scroll functions. The wrapper supplies the same built-ins for the initial
// Options and every update so both paths stay identical.
const virtualizerOptions = function virtualizerOptions<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
    rerender: () => void,
  ): ReactVirtualizerOptions<TScrollElement, TItemElement> {
    return {
      ...options,
      initialMeasurementsCache: options.initialMeasurementsCache?.map(
        (item) => ({ ...item }),
      ),
      observeElementOffset,
      observeElementRect,
      onChange: (current: CompatibleVirtualizerView, isSync: boolean): void => {
        if (options.useFlushSync !== false && isSync) {
          flushSync(() => {
            rerender();
          });
        } else {
          rerender();
        }
        options.onChange?.(current, isSync);
      },
      scrollToFn: elementScroll,
    };
  },
  toVirtualizerHandleOptions = function toVirtualizerHandleOptions<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
  ): VirtualizerHandleOptions<TScrollElement, TItemElement> {
    return {
      ...options,
      initialMeasurementsCache: options.initialMeasurementsCache?.map(
        (item) => ({ ...item }),
      ),
    };
  },
  useVirtualizer = function useVirtualizer<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
  ): {
    getTotalSize: () => number;
    getVirtualItems: () => VirtualItem[];
    measureElement: (node: TItemElement | null) => void;
    options: VirtualizerHandleOptions<TScrollElement, TItemElement>;
    renderVersion: number;
    scrollToIndex: (index: number, options?: Readonly<ScrollToOptions>) => void;
    scrollToOffset: (
      toOffset: number,
      { align, behavior }?: Readonly<ScrollToOptions>,
    ) => void;
  } {
    const [renderVersion, rerender] = useReducer(
        (version: number) => version + 1,
        0,
      ),
      // One Virtualizer Instance lives for the hook's lifetime; setOptions below
      // Applies each render's options without resetting its scroll state. Lazy
      // State runs only on mount, so no setter is needed.
      // eslint-disable-next-line react/hook-use-state -- lazy init only
      [instance] = useState(() => {
        const returnValue = new Virtualizer<TScrollElement, TItemElement>(
          virtualizerOptions(options, rerender),
        );
        return returnValue;
      });

    instance.setOptions(virtualizerOptions(options, rerender));

    useIsomorphicLayoutEffect(() => instance._didMount(), [instance]);
    useIsomorphicLayoutEffect(() => {
      instance._willUpdate();
    });

    // Return a fresh handle whenever the options or the virtualizer's own
    // Render version change. The React Compiler memoizes method calls on a
    // Stable object identity, which would freeze getVirtualItems() at its first
    // Result; a new handle per snapshot keeps callers reading live rows.
    return {
      getTotalSize: () => instance.getTotalSize(),
      getVirtualItems: () => instance.getVirtualItems(),
      measureElement: (node: TItemElement | null): void => {
        instance.measureElement(node);
      },
      options: toVirtualizerHandleOptions(options),
      renderVersion,
      scrollToIndex: instance.scrollToIndex,
      scrollToOffset: instance.scrollToOffset,
    };
  };

type CompatibleVirtualizerView = Readonly<{
  readonly cancelScroll: () => void;
  readonly getDistanceFromEnd: () => number;
  readonly getTotalSize: () => number;
  readonly getVirtualItemForOffset: (
    offset: number,
  ) => Readonly<VirtualItem> | undefined;
  readonly getVirtualItems: () => readonly Readonly<VirtualItem>[];
  readonly isAtEnd: (threshold?: number) => boolean;
  readonly isScrolling: boolean;
  readonly measure: () => void;
  readonly range: {
    readonly endIndex: number;
    readonly startIndex: number;
  } | null;
  readonly scrollOffset: number | null;
  readonly scrollRect: {
    readonly height: number;
    readonly width: number;
  } | null;
}>;

type VirtualizerHandleOptions<
  TScrollElement extends Element,
  TItemElement extends Element,
> = Readonly<
  Omit<
    ReactVirtualizerOptions<TScrollElement, TItemElement>,
    "observeElementRect" | "observeElementOffset" | "scrollToFn"
  >
>;

type CompatibleVirtualizerOptions<
  TScrollElement extends Element,
  TItemElement extends Element,
> = LockNode<
  Omit<
    ReactVirtualizerOptions<TScrollElement, TItemElement>,
    "observeElementRect" | "observeElementOffset" | "onChange" | "scrollToFn"
  >
> & {
  readonly onChange?: (
    instance: CompatibleVirtualizerView,
    isSync: boolean,
  ) => void;
};

export default useVirtualizer;
