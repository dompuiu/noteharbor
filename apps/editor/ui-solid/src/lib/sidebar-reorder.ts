interface Identified {
  readonly id: number | string;
}

const moveRecord = function moveRecord<T extends Identified>(
    records: readonly T[],
    fromIndex: number,
    toIndex: number,
  ): readonly T[] {
    const next = [...records],
      [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
  },
  steppedOrder = function steppedOrder<T extends Identified>(
    records: readonly T[],
    id: number | string,
    direction: number,
  ): readonly T["id"][] | undefined {
    const fromIndex = records.findIndex((record) => record.id === id),
      toIndex = fromIndex + direction;
    if (
      fromIndex === -1 ||
      toIndex < 0 ||
      toIndex >= records.length ||
      toIndex === fromIndex
    ) {
      return undefined;
    }
    return moveRecord(records, fromIndex, toIndex).map((record) => record.id);
  };

export default steppedOrder;
