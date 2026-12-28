/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Virtualizer wrapper owns a mutable TanStack instance and rebuilds its options from reactive reads. */
import {
  type ScrollToOptions,
  type VirtualItem,
  Virtualizer,
  type VirtualizerOptions,
  elementScroll,
  observeElementOffset,
  observeElementRect,
} from "@tanstack/virtual-core";
import { createEffect, createSignal, onSettled } from "solid-js";

interface VirtualizerView {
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
      observeElementRect,
      onChange: (current, isSync): void => {
        notify();
        options.onChange?.(current, isSync);
      },
      scrollToFn: elementScroll,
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
      currentOptions = optionsAccessor(),
      instance = new Virtualizer<TScrollElement, TItemElement>(
        buildOptions(currentOptions, notify),
      ),
      refresh = function refresh(): void {
        const options = optionsAccessor();
        instance.setOptions(buildOptions(options, notify));
      };

    createEffect(
      () => optionsAccessor(),
      () => {
        refresh();
        instance._willUpdate();
      },
    );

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
