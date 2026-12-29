/* oxlint-disable eslint/capitalized-comments -- jscpd markers wrap the React-parity reorder helpers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type SidebarTypes from "../types/sidebar";

type DropPlacement = SidebarTypes.DropPlacement;

interface Identified {
  readonly id: number | string;
}

interface DroppedOrderOptions<T extends Identified> {
  readonly draggedId: T["id"] | undefined;
  readonly placement: DropPlacement;
  readonly targetId: T["id"];
}

interface DropIndices {
  readonly startIndex: number;
  readonly targetIndex: number;
}

interface SteppedTargetOptions {
  readonly direction: number;
  readonly jump?: boolean;
}

/* jscpd:ignore-start */
const resolveSteppedTarget = function resolveSteppedTarget(
    length: number,
    index: number,
    step: SteppedTargetOptions,
  ): number {
    if (step.jump !== true) {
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
    records: readonly T[],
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
    indices: Readonly<DropIndices>,
  ): boolean {
    if (placement === "before") {
      return indices.startIndex === indices.targetIndex;
    }
    return indices.startIndex === indices.targetIndex + 1;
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
    records: readonly T[],
    fromIndex: number,
    toIndex: number,
  ): readonly T[] {
    const next = [...records],
      [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
  },
  /* jscpd:ignore-end */
  droppedArray = function droppedArray<T extends Identified>(
    records: readonly T[],
    indices: Readonly<DropIndices> | undefined,
    placement: DropPlacement,
  ): readonly T[] | undefined {
    if (!indices || isSameEdgeDrop(placement, indices)) {
      return undefined;
    }
    const rawInsertIndex = indices.targetIndex + dropOffset(placement),
      insertIndex = resolveInsertIndex(indices.startIndex, rawInsertIndex),
      next = moveRecord(records, indices.startIndex, insertIndex);
    if (next.every((record, index) => record.id === records[index].id)) {
      return undefined;
    }
    return next;
  },
  droppedOrder = function droppedOrder<T extends Identified>(
    records: readonly T[],
    { draggedId, placement, targetId }: Readonly<DroppedOrderOptions<T>>,
  ): readonly T["id"][] | undefined {
    if (draggedId === null || draggedId === undefined) {
      return undefined;
    }
    const indices = findDropIndices(records, draggedId, targetId),
      order = droppedArray(records, indices, placement);
    if (!order) {
      return undefined;
    }
    return order.map((record) => record.id);
  },
  steppedOrder = function steppedOrder<T extends Identified>(
    records: readonly T[],
    id: number | string | undefined,
    step: SteppedTargetOptions,
  ): readonly T["id"][] | undefined {
    const fromIndex = records.findIndex((record) => record.id === id),
      toIndex = resolveSteppedTarget(records.length, fromIndex, step);
    if (
      fromIndex === -1 ||
      toIndex < 0 ||
      toIndex >= records.length ||
      toIndex === fromIndex
    ) {
      return undefined;
    }
    return moveRecord(records, fromIndex, toIndex).map((record) => record.id);
  },
  dropPlacementAt = function dropPlacementAt(
    event: Readonly<{ readonly clientY: number }>,
    element: Readonly<{
      readonly getBoundingClientRect: () => {
        readonly height: number;
        readonly top: number;
      };
    }>,
  ): DropPlacement {
    const bounds = element.getBoundingClientRect();
    if (event.clientY < bounds.top + bounds.height / 2) {
      return "before";
    }
    return "after";
  },
  sidebarReorderModule = { dropPlacementAt, droppedOrder, steppedOrder };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { DropPlacement };

export default sidebarReorderModule;
