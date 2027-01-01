/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, typescript/prefer-readonly-parameter-types -- Virtualizer wrapper owns a mutable TanStack instance, option builders and helpers from reactive reads. */
import {
  type ScrollToOptions,
  type VirtualItem,
  Virtualizer,
  type VirtualizerOptions,
  elementScroll,
  observeElementOffset,
} from "@tanstack/virtual-core";
import { createEffect, createSignal, onSettled, untrack } from "solid-js";

interface VirtualizerView {
  readonly isScrolling: boolean;
  readonly range: {
    readonly endIndex: number;
    readonly startIndex: number;
  } | null;
  readonly scrollOffset: number | null;
  readonly scrollRect: {
    readonly height: number;
    readonly width: number;
  } | null;
  readonly cancelScroll: () => void;
  readonly getDistanceFromEnd: () => number;
  readonly getTotalSize: () => number;
  readonly getVirtualItemForOffset: (
    offset: number,
  ) => Readonly<VirtualItem> | undefined;
  readonly getVirtualItems: () => readonly Readonly<VirtualItem>[];
  readonly isAtEnd: (threshold?: number) => boolean;
  readonly measure: () => void;
}

interface VirtualizerHandle<
  TScrollElement extends Element,
  TItemElement extends Element,
> {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => VirtualItem[];
  readonly measureElement: (node: TItemElement | null) => void;
  readonly options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>;
  readonly renderVersion: () => number;
  readonly scrollToIndex: (
    index: number,
    options?: Readonly<ScrollToOptions>,
  ) => void;
  readonly scrollToOffset: (
    toOffset: number,
    options?: Readonly<ScrollToOptions>,
  ) => void;
}

type CompatibleVirtualizerOptions<
  TScrollElement extends Element,
  TItemElement extends Element,
> = Omit<
  VirtualizerOptions<TScrollElement, TItemElement>,
  "observeElementRect" | "observeElementOffset" | "onChange" | "scrollToFn"
> & {
  readonly onChange?: (instance: VirtualizerView, isSync: boolean) => void;
};

const copyInitialMeasurements = function copyInitialMeasurements<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
  ): VirtualizerOptions<
    TScrollElement,
    TItemElement
  >["initialMeasurementsCache"] {
    return options.initialMeasurementsCache?.map((item) => ({ ...item }));
  },
  handledInitialScroll = new WeakSet<Element>(),
  elementSize = function elementSize(element: Element): {
    readonly height: number;
    readonly width: number;
  } {
    if (element instanceof HTMLElement) {
      return { height: element.offsetHeight, width: element.offsetWidth };
    }
    return { height: element.clientHeight, width: element.clientWidth };
  },
  observedRect = function observedRect(
    entry: ResizeObserverEntry | undefined,
    element: Element,
  ): { readonly height: number; readonly width: number } {
    const box = entry?.borderBoxSize.at(0);
    if (box !== undefined) {
      return { height: box.blockSize, width: box.inlineSize };
    }
    const { contentRect } = entry ?? {};
    if (contentRect !== undefined) {
      return { height: contentRect.height, width: contentRect.width };
    }
    return elementSize(element);
  },
  // Use ResizeObserver entries so mounting the table does not force a layout.
  observeElementRectFromResizeObserver =
    function observeElementRectFromResizeObserver<
      TScrollElement extends Element,
      TItemElement extends Element,
    >(
      instance: Virtualizer<TScrollElement, TItemElement>,
      callback: (rect: {
        readonly height: number;
        readonly width: number;
      }) => void,
    ): (() => void) | undefined {
      const { scrollElement } = instance;
      if (!scrollElement) {
        return undefined;
      }
      const handleSize = function handleSize(size: {
        readonly height: number;
        readonly width: number;
      }): void {
        callback({
          height: Math.round(size.height),
          width: Math.round(size.width),
        });
      };
      const ResizeObserverConstructor =
        instance.targetWindow?.ResizeObserver ?? globalThis.ResizeObserver;
      if (typeof ResizeObserverConstructor !== "function") {
        handleSize(elementSize(scrollElement));
        return undefined;
      }
      const observer = new ResizeObserverConstructor((entries): void => {
        handleSize(observedRect(entries.at(0), scrollElement));
      });
      observer.observe(scrollElement, { box: "border-box" });
      return (): void => {
        observer.disconnect();
      };
    },
  buildHandleOptions = function buildHandleOptions<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
  ): CompatibleVirtualizerOptions<TScrollElement, TItemElement> {
    return {
      ...options,
      initialMeasurementsCache: copyInitialMeasurements(options),
    };
  },
  buildOptions = function buildOptions<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    options: CompatibleVirtualizerOptions<TScrollElement, TItemElement>,
    notify: () => void,
  ): VirtualizerOptions<TScrollElement, TItemElement> {
    return {
      ...options,
      initialMeasurementsCache: copyInitialMeasurements(options),
      observeElementOffset,
      observeElementRect: observeElementRectFromResizeObserver,
      onChange: (current, isSync): void => {
        notify();
        options.onChange?.(current, isSync);
      },
      scrollToFn: (offset, scrollOptions, instance): void => {
        const target = offset + (scrollOptions.adjustments ?? 0),
          element = instance.scrollElement;
        if (element !== null && !handledInitialScroll.has(element)) {
          handledInitialScroll.add(element);
          // Skip TanStack's mount-time scrollTo(0) to avoid forcing layout.
          if (target === 0) {
            return;
          }
        }
        elementScroll(offset, scrollOptions, instance);
      },
    };
  },
  useVirtualizer = function useVirtualizer<
    TScrollElement extends Element,
    TItemElement extends Element,
  >(
    optionsAccessor: () => CompatibleVirtualizerOptions<
      TScrollElement,
      TItemElement
    >,
  ): VirtualizerHandle<TScrollElement, TItemElement> {
    const [renderVersion, setRenderVersion] = createSignal(0),
      notify = function notify(): void {
        setRenderVersion((version) => version + 1);
      },
      // Seed the external instance once; the effect below applies later changes.
      currentOptions = untrack(optionsAccessor),
      instance = new Virtualizer<TScrollElement, TItemElement>(
        buildOptions(currentOptions, notify),
      );

    let isInitialEffectRun = true;
    createEffect(optionsAccessor, (options) => {
      instance.setOptions(buildOptions(options, notify));
      instance._willUpdate();
      if (!isInitialEffectRun) {
        // Options changes such as a new row count do not notify on their own.
        // Bump renderVersion so virtual items and spacers recalculate.
        notify();
      }
      isInitialEffectRun = false;
    });

    onSettled((): (() => void) => instance._didMount());

    return {
      getTotalSize: (): number => {
        renderVersion();
        return instance.getTotalSize();
      },
      getVirtualItems: (): VirtualItem[] => {
        renderVersion();
        return instance.getVirtualItems();
      },
      measureElement: (node: TItemElement | null): void => {
        instance.measureElement(node);
      },
      get options(): CompatibleVirtualizerOptions<
        TScrollElement,
        TItemElement
      > {
        return buildHandleOptions(optionsAccessor());
      },
      renderVersion,
      scrollToIndex: instance.scrollToIndex,
      scrollToOffset: instance.scrollToOffset,
    };
  };

export default useVirtualizer;
