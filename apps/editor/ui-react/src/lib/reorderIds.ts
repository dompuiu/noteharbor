export type DropPlacement = "before" | "after";

interface Identified {
  id: number | string;
}

// The order a list takes after one row is dropped above or below another.
// Returns undefined when the drop changes nothing: an unknown row, a drop on the
// Row's own edge, or an order that lands the same. The caller hands the ids to
// The provider and lets the server's order paint.
export const droppedOrder = function droppedOrder<T extends Identified>(
    records: T[],
    draggedId: T["id"] | undefined,
    targetId: T["id"],
    placement: DropPlacement,
  ): T["id"][] | undefined {
    if (draggedId == undefined) {
      return undefined;
    }

    const startIndex = records.findIndex((record) => record.id === draggedId),
      targetIndex = records.findIndex((record) => record.id === targetId);

    if (startIndex === -1 || targetIndex === -1) {
      return undefined;
    }

    {
      let rawInsertIndex, value;

      if (placement === "after") {
        value = 1;
      } else {
        value = 0;
      }
      rawInsertIndex = targetIndex + value;

      // Dropping on your own top or bottom edge is a no-op the pointer cannot see
      // Any other way.
      if (
        (placement === "before" && startIndex === targetIndex) ||
        (placement === "after" && startIndex === targetIndex + 1)
      ) {
        return undefined;
      }

      {
        const next = [...records],
          [moved] = next.splice(startIndex, 1);
        let insertIndex;
        if (startIndex < rawInsertIndex) {
          insertIndex = rawInsertIndex - 1;
        } else {
          insertIndex = rawInsertIndex;
        }

        next.splice(insertIndex, 0, moved);

        // A drop further away can still resolve to the same order.
        if (next.every((record, index) => record.id === records[index].id)) {
          return undefined;
        }

        return next.map((record) => record.id);
      }
    }
  },
  // The order after a Move button or a Shift+arrow jump moves one row by
  // `direction` places, or straight to the matching edge with `jump`.
  steppedOrder = function steppedOrder<T extends Identified>(
    records: T[],
    id: T["id"] | undefined,
    direction: number,
    { jump = false }: { jump?: boolean } = {},
  ): T["id"][] | undefined {
    const index = records.findIndex((record) => record.id === id);

    if (index === -1) {
      return undefined;
    }

    {
      let targetIndex;
      if (jump) {
        if (direction < 0) {
          targetIndex = 0;
        } else {
          targetIndex = records.length - 1;
        }
      } else {
        targetIndex = index + direction;
      }

      if (
        targetIndex === index ||
        targetIndex < 0 ||
        targetIndex >= records.length
      ) {
        return undefined;
      }

      {
        const next = [...records],
          [moved] = next.splice(index, 1);

        next.splice(targetIndex, 0, moved);

        return next.map((record) => record.id);
      }
    }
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
  };
