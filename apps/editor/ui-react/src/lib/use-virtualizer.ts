import {
  type ReactVirtualizerOptions,
  type ScrollToOptions,
  type VirtualItem,
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect,
} from "@tanstack/react-virtual";
import { useEffect, useLayoutEffect, useReducer } from "react";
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
type VirtualizerChangeHandler = (
  current: CompatibleVirtualizerView,
  isSync: boolean,
) => void;

interface VirtualizerHandle<
  TScrollElement extends Element,
  TItemElement extends Element,
> {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => VirtualItem[];
  readonly measureElement: (node: TItemElement | null) => void;
  readonly options: VirtualizerHandleOptions<TScrollElement, TItemElement>;
  readonly renderVersion: number;
  readonly scrollToIndex: (
    index: number,
    options?: Readonly<ScrollToOptions>,
  ) => void;
  readonly scrollToOffset: (
    toOffset: number,
    { align, behavior }?: Readonly<ScrollToOptions>,
  ) => void;
}

interface VirtualizerInstance<
  TScrollElement extends Element,
  TItemElement extends Element,
> {
  readonly _didMount: () => () => void;
  readonly _willUpdate: () => void;
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => VirtualItem[];
  readonly measureElement: (node: TItemElement | null) => void;
  readonly scrollToIndex: VirtualizerHandle<
    TScrollElement,
    TItemElement
  >["scrollToIndex"];
  readonly scrollToOffset: VirtualizerHandle<
    TScrollElement,
    TItemElement
  >["scrollToOffset"];
}

interface VirtualizerState<TInstance> {
  readonly instance: TInstance;
}

interface VirtualizerInit<
  TScrollElement extends Element,
  TItemElement extends Element,
> {
  readonly options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>;
  readonly rerender: () => void;
}

const virtualizerChangeHandler = function virtualizerChangeHandler<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
    rerender: () => void,
  ): VirtualizerChangeHandler {
    return (current, isSync): void => {
      if (options.useFlushSync !== false && isSync) {
        flushSync(() => {
          rerender();
        });
      } else {
        rerender();
      }
      options.onChange?.(current, isSync);
    };
  },
  virtualizerOptions = function virtualizerOptions<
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
      onChange: virtualizerChangeHandler(options, rerender),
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
  virtualizerStateReducer = function virtualizerStateReducer<TInstance>(
    state: VirtualizerState<TInstance>,
  ): VirtualizerState<TInstance> {
    return state;
  },
  virtualizerStateInitializer = function virtualizerStateInitializer<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    initial: VirtualizerInit<TScrollElement, TItemElement>,
  ): VirtualizerState<Virtualizer<TScrollElement, TItemElement>> {
    const instance = new Virtualizer<TScrollElement, TItemElement>(
      virtualizerOptions(initial.options, initial.rerender),
    );
    return { instance };
  },
  useVirtualizerRenderVersion =
    function useVirtualizerRenderVersion(): readonly [number, () => void] {
      const [renderVersion, rerender] = useReducer(
        (version: number) => version + 1,
        0,
      );

      return [renderVersion, rerender];
    },
  // One Virtualizer Instance lives for the hook's lifetime; setOptions below
  // Applies each render's options without resetting its scroll state. Lazy
  // State runs only on mount, so no setter is needed.
  useVirtualizerInstance = function useVirtualizerInstance<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
    rerender: () => void,
  ): Virtualizer<TScrollElement, TItemElement> {
    const [state] = useReducer<
      VirtualizerState<Virtualizer<TScrollElement, TItemElement>>,
      VirtualizerInit<TScrollElement, TItemElement>,
      []
    >(
      virtualizerStateReducer,
      { options, rerender },
      virtualizerStateInitializer,
    );

    return state.instance;
  },
  useVirtualizerSynchronization = function useVirtualizerSynchronization<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(instance: VirtualizerInstance<TScrollElement, TItemElement>): void {
    useIsomorphicLayoutEffect(() => instance._didMount(), [instance]);
    useIsomorphicLayoutEffect(() => {
      instance._willUpdate();
    });
  },
  createVirtualizerHandle = function createVirtualizerHandle<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    instance: VirtualizerInstance<TScrollElement, TItemElement>,
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
    renderVersion: number,
  ): VirtualizerHandle<TScrollElement, TItemElement> {
    return {
      getTotalSize: (): number => instance.getTotalSize(),
      getVirtualItems: (): VirtualItem[] => instance.getVirtualItems(),
      measureElement: (node: TItemElement | null): void => {
        instance.measureElement(node);
      },
      options: toVirtualizerHandleOptions(options),
      renderVersion,
      scrollToIndex: instance.scrollToIndex,
      scrollToOffset: instance.scrollToOffset,
    };
  },
  useVirtualizer = function useVirtualizer<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
  ): VirtualizerHandle<TScrollElement, TItemElement> {
    const [renderVersion, rerender] = useVirtualizerRenderVersion(),
      instance = useVirtualizerInstance(options, rerender);

    instance.setOptions(virtualizerOptions(options, rerender));
    useVirtualizerSynchronization(instance);
    return createVirtualizerHandle(instance, options, renderVersion);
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
