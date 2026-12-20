type DropPlacement = "before" | "after";

interface Identified {
  id: number | string;
}

interface DropIndices {
  startIndex: number;
  targetIndex: number;
}

interface DroppedOrderOptions<T extends Identified> {
  draggedId: T["id"] | undefined;
  placement: DropPlacement;
  targetId: T["id"];
}

interface SteppedTargetOptions {
  direction: number;
  jump?: boolean;
}

let resolveSteppedTarget = function resolveSteppedTarget(
    length: number,
    index: number,
    step: SteppedTargetOptions,
  ): number {
    if (!step.jump) {
      return index + step.direction;
    }

    if (step.direction < 0) {
      return 0;
    }

    return length - 1;
  },
  dropOffset = function dropOffset(placement: DropPlacement): number {
    if (placement === "after") {
      return 1;
    }

    return 0;
  },
  findDropIndices = function findDropIndices<T extends Identified>(
    records: T[],
    draggedId: T["id"] | undefined,
    targetId: T["id"],
  ): DropIndices | undefined {
    const startIndex = records.findIndex((record) => record.id === draggedId),
      targetIndex = records.findIndex((record) => record.id === targetId);

    if (startIndex === -1 || targetIndex === -1) {
      return undefined;
    }

    return { startIndex, targetIndex };
  },
  isSameEdgeDrop = function isSameEdgeDrop(
    placement: DropPlacement,
    { startIndex, targetIndex }: DropIndices,
  ): boolean {
    if (placement === "before") {
      return startIndex === targetIndex;
    }

    return startIndex === targetIndex + 1;
  },
  resolveInsertIndex = function resolveInsertIndex(
    startIndex: number,
    rawInsertIndex: number,
  ): number {
    if (startIndex < rawInsertIndex) {
      return rawInsertIndex - 1;
    }

    return rawInsertIndex;
  },
  moveRecord = function moveRecord<T extends Identified>(
    records: T[],
    fromIndex: number,
    toIndex: number,
  ): T[] {
    const next = [...records],
      [moved] = next.splice(fromIndex, 1);

    next.splice(toIndex, 0, moved);
    return next;
  },
  buildDroppedArray = function buildDroppedArray<T extends Identified>(
    records: T[],
    indices: DropIndices | undefined,
    placement: DropPlacement,
  ): T[] | undefined {
    if (!indices || isSameEdgeDrop(placement, indices)) {
      return undefined;
    }

    const { startIndex, targetIndex } = indices,
      rawInsertIndex = targetIndex + dropOffset(placement),
      insertIndex = resolveInsertIndex(startIndex, rawInsertIndex),
      next = moveRecord(records, startIndex, insertIndex);

    // A drop further away can still resolve to the same order.
    if (next.every((record, index) => record.id === records[index].id)) {
      return undefined;
    }

    return next;
  },
  buildSteppedArray = function buildSteppedArray<T extends Identified>(
    records: T[],
    id: T["id"] | undefined,
    step: SteppedTargetOptions,
  ): T["id"][] | undefined {
    const index = records.findIndex((record) => record.id === id),
      targetIndex = resolveSteppedTarget(records.length, index, step);

    if (
      index === -1 ||
      targetIndex === index ||
      targetIndex < 0 ||
      targetIndex >= records.length
    ) {
      return undefined;
    }

    return moveRecord(records, index, targetIndex).map((record) => record.id);
  };

// The order a list takes after one row is dropped above or below another.
// Returns undefined when the drop changes nothing: an unknown row, a drop on the
// Row's own edge, or an order that lands the same. The caller hands the ids to
// The provider and lets the server's order paint.
const droppedOrder = function droppedOrder<T extends Identified>(
    records: T[],
    { draggedId, placement, targetId }: DroppedOrderOptions<T>,
  ): T["id"][] | undefined {
    if (draggedId == undefined) {
      return undefined;
    }

    const indices = findDropIndices(records, draggedId, targetId),
      order = buildDroppedArray(records, indices, placement);

    if (!order) {
      return undefined;
    }

    return order.map((record) => record.id);
  },
  // The order after a Move button or a Shift+arrow jump moves one row by
  // `direction` places, or straight to the matching edge with `jump`.
  steppedOrder = function steppedOrder<T extends Identified>(
    records: T[],
    id: T["id"] | undefined,
    step: SteppedTargetOptions,
  ): T["id"][] | undefined {
    return buildSteppedArray(records, id, step);
  },
  // Which edge of a row the pointer sits on. The caller passes the dragging
  // Event and the element it hovers.
  dropPlacementAt = function dropPlacementAt(
    event: { clientY: number },
    element: { getBoundingClientRect: () => { height: number; top: number } },
  ): DropPlacement {
    const bounds = element.getBoundingClientRect();

    if (event.clientY < bounds.top + bounds.height / 2) {
      return "before";
    }
    return "after";
  },
  reorderIdsModule = {
    dropPlacementAt,
    droppedOrder,
    steppedOrder,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { DropPlacement };

export default reorderIdsModule;
