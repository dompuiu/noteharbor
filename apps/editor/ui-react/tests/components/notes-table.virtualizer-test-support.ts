interface VirtualItemSnapshot {
  readonly end: number;
  readonly index: number;
  readonly key: number;
  readonly size: number;
  readonly start: number;
}

const buildVirtualItems = function buildVirtualItems(
    count: number,
    rowHeight: number,
  ): VirtualItemSnapshot[] {
    const items = Array.from({ length: count }, (_, index) => {
      const item = {
        end: (index + 1) * rowHeight,
        index,
        key: index,
        size: rowHeight,
        start: index * rowHeight,
      };
      return item;
    });
    return items;
  },
  virtualizerTestSupport = { buildVirtualItems };

export default virtualizerTestSupport;
