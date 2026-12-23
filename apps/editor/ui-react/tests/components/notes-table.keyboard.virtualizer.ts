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
  virtualizerModule = {
    default: ({ count }: { readonly count: number }): Virtualizer => {
      const returnValue = {
        getTotalSize: (): number => count * ROW_HEIGHT,
        getVirtualItems: (): readonly VirtualItem[] => {
          const returnValue = Array.from(
            { length: count },
            (_, index): VirtualItem => {
              const returnValue = {
                end: (index + 1) * ROW_HEIGHT,
                index,
                key: index,
                size: ROW_HEIGHT,
                start: index * ROW_HEIGHT,
              };
              return returnValue;
            },
          ).filter((item: { readonly index: number }): boolean => {
            const isVisible =
              item.index >= virtualWindow.start &&
              item.index < virtualWindow.end;
            return isVisible;
          });
          return returnValue;
        },
        measureElement: (): void => {},
        scrollToIndex: (): void => {},
        scrollToOffset: (): void => {},
      };
      return returnValue;
    },
    virtualWindow,
  };

export default virtualizerModule;
