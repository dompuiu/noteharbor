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
  readonly scrollToIndex: () => void;
  readonly scrollToOffset: () => void;
}

const ROW_HEIGHT = 43,
  virtualWindow = {
    end: Number.POSITIVE_INFINITY,
    start: 0,
  },
  virtualItemFor = function virtualItemFor(index: number): VirtualItem {
    const returnValue = {
      end: (index + 1) * ROW_HEIGHT,
      index,
      key: index,
      size: ROW_HEIGHT,
      start: index * ROW_HEIGHT,
    };
    return returnValue;
  },
  isVisibleItem = function isVisibleItem(index: number): boolean {
    const isVisible = index >= virtualWindow.start && index < virtualWindow.end;
    return isVisible;
  },
  virtualItemsFor = function virtualItemsFor(
    count: number,
  ): readonly VirtualItem[] {
    const returnValue = Array.from({ length: count }, (_, index): VirtualItem =>
      virtualItemFor(index),
    ).filter((item: { readonly index: number }): boolean =>
      isVisibleItem(item.index),
    );
    return returnValue;
  },
  createVirtualizer = function createVirtualizer({
    count,
  }: {
    readonly count: number;
  }): Virtualizer {
    const returnValue = {
      getTotalSize: (): number => count * ROW_HEIGHT,
      getVirtualItems: (): readonly VirtualItem[] => virtualItemsFor(count),
      measureElement: (): void => undefined,
      scrollToIndex: (): void => undefined,
      scrollToOffset: (): void => undefined,
    };
    return returnValue;
  },
  virtualizerModule = {
    default: createVirtualizer,
    virtualWindow,
  };

export default virtualizerModule;
