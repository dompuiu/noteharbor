import {
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect,
} from "@tanstack/react-virtual";
import { useEffect, useLayoutEffect, useMemo, useReducer } from "react";
import type { ReactVirtualizerOptions } from "@tanstack/react-virtual";
import { flushSync } from "react-dom";

let useIsomorphicLayoutEffect, virtualizerOptions;
if (typeof document !== "undefined") {
  useIsomorphicLayoutEffect = useLayoutEffect;
} else {
  useIsomorphicLayoutEffect = useEffect;
}

// TanStack Virtual's hooks and class both default to their own observers and
// Scroll functions. The wrapper supplies the same built-ins for the initial
// Options and every update so both paths stay identical.
virtualizerOptions = function virtualizerOptions<
  TScrollElement extends Element,
  TItemElement extends Element,
>(
  options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
  rerender: () => void,
): ReactVirtualizerOptions<TScrollElement, TItemElement> {
  return {
    ...options,
    observeElementOffset,
    observeElementRect,
    onChange: (current, sync) => {
      if (options.useFlushSync !== false && sync) {
        flushSync(() => rerender());
      } else {
        rerender();
      }
      options.onChange?.(current, sync);
    },
    scrollToFn: elementScroll,
  };
};

// The React Compiler skips components and hooks that call TanStack Virtual's
// `useVirtualizer()`, because the returned instance has mutable methods. This
// Hook drives the Virtualizer class directly, keeping the same options and
// Lifecycle without exposing the incompatible hook API to the compiler.
const useVirtualizer = function useVirtualizer<
  TScrollElement extends Element,
  TItemElement extends Element,
>(options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>) {
  const [renderVersion, rerender] = useReducer(
      (version: number) => version + 1,
      0,
    ),
    instance = useMemo(
      () =>
        new Virtualizer<TScrollElement, TItemElement>(
          virtualizerOptions(options, rerender),
        ),
      [],
    );

  instance.setOptions(virtualizerOptions(options, rerender));

  useIsomorphicLayoutEffect(() => instance._didMount(), [instance]);
  useIsomorphicLayoutEffect(() => instance._willUpdate());

  // Return a fresh handle whenever the options or the virtualizer's own
  // Render version change. The React Compiler memoizes method calls on a
  // Stable object identity, which would freeze getVirtualItems() at its first
  // Result; a new handle per snapshot keeps callers reading live rows.
  return {
    getTotalSize: () => instance.getTotalSize(),
    getVirtualItems: () => instance.getVirtualItems(),
    measureElement: (node: TItemElement | null) =>
      instance.measureElement(node),
    options,
    renderVersion,
    scrollToIndex: instance.scrollToIndex,
    scrollToOffset: instance.scrollToOffset,
  };
};

type CompatibleVirtualizerOptions<
  TScrollElement extends Element,
  TItemElement extends Element,
> = Omit<
  ReactVirtualizerOptions<TScrollElement, TItemElement>,
  "observeElementRect" | "observeElementOffset" | "scrollToFn"
>;

export default useVirtualizer;
