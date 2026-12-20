import { describe, expect, test } from "vitest";
import reorderIdsModule from "./reorder-ids";

let { dropPlacementAt, droppedOrder, steppedOrder } = reorderIdsModule;

const THIRD_ROW_ID = 3,
  MISSING_ROW_ID = 9,
  rows = [{ id: 1 }, { id: 2 }, { id: THIRD_ROW_ID }];

describe("droppedOrder", () => {
  test("moves a row down past its target", () => {
    expect.hasAssertions();
    expect(droppedOrder(rows, 1, THIRD_ROW_ID, "after")).toStrictEqual([
      2,
      THIRD_ROW_ID,
      1,
    ]);
    expect(droppedOrder(rows, 1, 2, "after")).toStrictEqual([
      2,
      1,
      THIRD_ROW_ID,
    ]);
    expect(droppedOrder(rows, 1, THIRD_ROW_ID, "before")).toStrictEqual([
      2,
      1,
      THIRD_ROW_ID,
    ]);
  });

  test("moves a row up before its target", () => {
    expect.hasAssertions();
    expect(droppedOrder(rows, THIRD_ROW_ID, 1, "before")).toStrictEqual([
      THIRD_ROW_ID,
      1,
      2,
    ]);
    expect(droppedOrder(rows, 2, 1, "before")).toStrictEqual([
      2,
      1,
      THIRD_ROW_ID,
    ]);
  });

  test("refuses a drop on the row's own edge", () => {
    expect.hasAssertions();
    expect(droppedOrder(rows, 2, 2, "before")).toBeUndefined();
    expect(droppedOrder(rows, 2, 2, "after")).toBeUndefined();
  });

  test("refuses a drop that lands the same order", () => {
    expect.hasAssertions();
    // Moving 1 after 2 is a real move; moving 1 after 1 is not.
    expect(droppedOrder([{ id: 1 }, { id: 2 }], 2, 1, "before")).toStrictEqual([
      2, 1,
    ]);
    expect(droppedOrder([{ id: 1 }, { id: 2 }], 1, 1, "after")).toBeUndefined();
  });

  test("refuses unknown rows and a missing dragged row", () => {
    expect.hasAssertions();
    expect(droppedOrder(rows, MISSING_ROW_ID, 1, "before")).toBeUndefined();
    expect(droppedOrder(rows, 1, MISSING_ROW_ID, "after")).toBeUndefined();
    expect(droppedOrder(rows, undefined, 1, "before")).toBeUndefined();
  });
});

describe("steppedOrder", () => {
  test("moves one place in either direction", () => {
    expect.hasAssertions();
    expect(steppedOrder(rows, 1, 1)).toStrictEqual([2, 1, THIRD_ROW_ID]);
    expect(steppedOrder(rows, THIRD_ROW_ID, -1)).toStrictEqual([
      1,
      THIRD_ROW_ID,
      2,
    ]);
  });

  test("jumps to the matching edge", () => {
    expect.hasAssertions();
    expect(steppedOrder(rows, THIRD_ROW_ID, -1, { jump: true })).toStrictEqual([
      THIRD_ROW_ID,
      1,
      2,
    ]);
    expect(steppedOrder(rows, 1, 1, { jump: true })).toStrictEqual([
      2,
      THIRD_ROW_ID,
      1,
    ]);
  });

  test("refuses a move past either edge", () => {
    expect.hasAssertions();
    expect(steppedOrder(rows, 1, -1)).toBeUndefined();
    expect(steppedOrder(rows, THIRD_ROW_ID, 1)).toBeUndefined();
    expect(steppedOrder(rows, 1, -1, { jump: true })).toBeUndefined();
  });

  test("refuses an unknown or missing row", () => {
    expect.hasAssertions();
    expect(steppedOrder(rows, MISSING_ROW_ID, 1)).toBeUndefined();
    expect(steppedOrder(rows, undefined, 1)).toBeUndefined();
  });
});

describe("dropPlacementAt", () => {
  const row = { getBoundingClientRect: () => ({ height: 40, top: 100 }) };

  test("puts the line above the row's midpoint and below the rest", () => {
    expect.hasAssertions();
    expect(dropPlacementAt({ clientY: 110 }, row)).toBe("before");
    expect(dropPlacementAt({ clientY: 120 }, row)).toBe("after");
    expect(dropPlacementAt({ clientY: 121 }, row)).toBe("after");
  });
});
