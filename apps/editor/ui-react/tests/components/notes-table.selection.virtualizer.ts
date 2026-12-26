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
  makeVirtualItem = function makeVirtualItem(index: number): VirtualItem {
    return {
      end: (index + 1) * ROW_HEIGHT,
      index,
      key: index,
      size: ROW_HEIGHT,
      start: index * ROW_HEIGHT,
    };
  },
  makeVirtualItemAt = function makeVirtualItemAt(
    _value: unknown,
    index: number,
  ): VirtualItem {
    return makeVirtualItem(index);
  },
  makeVirtualItems = function makeVirtualItems(
    count: number,
  ): readonly VirtualItem[] {
    return Array.from({ length: count }, makeVirtualItemAt);
  },
  virtualizerModule = {
    default: ({ count }: { readonly count: number }): Virtualizer => {
      const returnValue = {
        getTotalSize: (): number => count * ROW_HEIGHT,
        getVirtualItems: (): readonly VirtualItem[] => makeVirtualItems(count),
        measureElement: (): void => undefined,
        scrollToIndex: (): void => undefined,
        scrollToOffset: (): void => undefined,
      };
      return returnValue;
    },
  };

export default virtualizerModule;
