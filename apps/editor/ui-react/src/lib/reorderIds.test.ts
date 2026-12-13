import { describe, expect, test } from "vitest";
import { dropPlacementAt, droppedOrder, steppedOrder } from "./reorderIds";

const rows = [{ id: 1 }, { id: 2 }, { id: 3 }];

describe("droppedOrder", () => {
  test("moves a row down past its target", () => {
    expect(droppedOrder(rows, 1, 3, "after")).toEqual([2, 3, 1]);
    expect(droppedOrder(rows, 1, 2, "after")).toEqual([2, 1, 3]);
    expect(droppedOrder(rows, 1, 3, "before")).toEqual([2, 1, 3]);
  });

  test("moves a row up before its target", () => {
    expect(droppedOrder(rows, 3, 1, "before")).toEqual([3, 1, 2]);
    expect(droppedOrder(rows, 2, 1, "before")).toEqual([2, 1, 3]);
  });

  test("refuses a drop on the row's own edge", () => {
    expect(droppedOrder(rows, 2, 2, "before")).toBeNull();
    expect(droppedOrder(rows, 2, 2, "after")).toBeNull();
  });

  test("refuses a drop that lands the same order", () => {
    // Moving 1 after 2 is a real move; moving 1 after 1 is not.
    expect(droppedOrder([{ id: 1 }, { id: 2 }], 2, 1, "before")).toEqual([
      2, 1,
    ]);
    expect(droppedOrder([{ id: 1 }, { id: 2 }], 1, 1, "after")).toBeNull();
  });

  test("refuses unknown rows and a missing dragged row", () => {
    expect(droppedOrder(rows, 9, 1, "before")).toBeNull();
    expect(droppedOrder(rows, 1, 9, "after")).toBeNull();
    expect(droppedOrder(rows, null, 1, "before")).toBeNull();
  });
});

describe("steppedOrder", () => {
  test("moves one place in either direction", () => {
    expect(steppedOrder(rows, 1, 1)).toEqual([2, 1, 3]);
    expect(steppedOrder(rows, 3, -1)).toEqual([1, 3, 2]);
  });

  test("jumps to the matching edge", () => {
    expect(steppedOrder(rows, 3, -1, { jump: true })).toEqual([3, 1, 2]);
    expect(steppedOrder(rows, 1, 1, { jump: true })).toEqual([2, 3, 1]);
  });

  test("refuses a move past either edge", () => {
    expect(steppedOrder(rows, 1, -1)).toBeNull();
    expect(steppedOrder(rows, 3, 1)).toBeNull();
    expect(steppedOrder(rows, 1, -1, { jump: true })).toBeNull();
  });

  test("refuses an unknown or missing row", () => {
    expect(steppedOrder(rows, 9, 1)).toBeNull();
    expect(steppedOrder(rows, null, 1)).toBeNull();
  });
});

describe("dropPlacementAt", () => {
  const row = { getBoundingClientRect: () => ({ top: 100, height: 40 }) };

  test("puts the line above the row's midpoint and below the rest", () => {
    expect(dropPlacementAt({ clientY: 110 }, row)).toBe("before");
    expect(dropPlacementAt({ clientY: 120 }, row)).toBe("after");
    expect(dropPlacementAt({ clientY: 121 }, row)).toBe("after");
  });
});
