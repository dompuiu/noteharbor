import { describe, expect, test } from "vitest";
import reorderIdsModule from "../../src/lib/reorder-ids";

const { dropPlacementAt, droppedOrder, steppedOrder } = reorderIdsModule,
  THIRD_ROW_ID = 3,
  MISSING_ROW_ID = 9,
  rows = [{ id: 1 }, { id: 2 }, { id: THIRD_ROW_ID }],
  boundingRect = function boundingRect(): { height: number; top: number } {
    return {
      height: 40,
      top: 100,
    };
  },
  runDropDown = function runDropDown(): void {
    expect(
      droppedOrder(rows, {
        draggedId: 1,
        placement: "after",
        targetId: THIRD_ROW_ID,
      }),
    ).toStrictEqual([2, THIRD_ROW_ID, 1]);
    expect(
      droppedOrder(rows, { draggedId: 1, placement: "after", targetId: 2 }),
    ).toStrictEqual([2, 1, THIRD_ROW_ID]);
    expect(
      droppedOrder(rows, {
        draggedId: 1,
        placement: "before",
        targetId: THIRD_ROW_ID,
      }),
    ).toStrictEqual([2, 1, THIRD_ROW_ID]);
  },
  expectDropRefused = function expectDropRefused(
    draggedId: number | undefined,
    placement: Parameters<typeof droppedOrder>[1]["placement"],
    targetId: number,
  ): void {
    expect(
      droppedOrder(rows, { draggedId, placement, targetId }),
    ).toBeUndefined();
  },
  runUnknownDrops = function runUnknownDrops(): void {
    expectDropRefused(MISSING_ROW_ID, "before", 1);
    expectDropRefused(1, "after", MISSING_ROW_ID);
    expectDropRefused(undefined, "before", 1);
  };

describe("droppedOrder", () => {
  test("moves a row down past its target", () => {
    expect.hasAssertions();

    runDropDown();
  });
});

describe("droppedOrder part 2", () => {
  test("moves a row up before its target", () => {
    expect.hasAssertions();
    expect(
      droppedOrder(rows, {
        draggedId: THIRD_ROW_ID,
        placement: "before",
        targetId: 1,
      }),
    ).toStrictEqual([THIRD_ROW_ID, 1, 2]);
    expect(
      droppedOrder(rows, { draggedId: 2, placement: "before", targetId: 1 }),
    ).toStrictEqual([2, 1, THIRD_ROW_ID]);
  });
});

describe("droppedOrder part 3", () => {
  test("refuses a drop on the row's own edge", () => {
    expect.hasAssertions();
    expect(
      droppedOrder(rows, { draggedId: 2, placement: "before", targetId: 2 }),
    ).toBeUndefined();
    expect(
      droppedOrder(rows, { draggedId: 2, placement: "after", targetId: 2 }),
    ).toBeUndefined();
  });
});

describe("droppedOrder part 4", () => {
  test("refuses a drop that lands the same order", () => {
    expect.hasAssertions();
    // Moving 1 after 2 is a real move; moving 1 after 1 is not.
    expect(
      droppedOrder([{ id: 1 }, { id: 2 }], {
        draggedId: 2,
        placement: "before",
        targetId: 1,
      }),
    ).toStrictEqual([2, 1]);
    expect(
      droppedOrder([{ id: 1 }, { id: 2 }], {
        draggedId: 1,
        placement: "after",
        targetId: 1,
      }),
    ).toBeUndefined();
  });
});

describe("droppedOrder part 5", () => {
  test("refuses unknown rows and a missing dragged row", () => {
    expect.hasAssertions();

    runUnknownDrops();
  });
});

describe("steppedOrder", () => {
  test("moves one place in either direction", () => {
    expect.hasAssertions();
    expect(steppedOrder(rows, 1, { direction: 1 })).toStrictEqual([
      2,
      1,
      THIRD_ROW_ID,
    ]);
    expect(steppedOrder(rows, THIRD_ROW_ID, { direction: -1 })).toStrictEqual([
      1,
      THIRD_ROW_ID,
      2,
    ]);
  });
});

describe("steppedOrder part 2", () => {
  test("jumps to the matching edge", () => {
    expect.hasAssertions();
    expect(
      steppedOrder(rows, THIRD_ROW_ID, { direction: -1, jump: true }),
    ).toStrictEqual([THIRD_ROW_ID, 1, 2]);
    expect(steppedOrder(rows, 1, { direction: 1, jump: true })).toStrictEqual([
      2,
      THIRD_ROW_ID,
      1,
    ]);
  });
});

describe("steppedOrder part 3", () => {
  test("refuses a move past either edge", () => {
    expect.hasAssertions();
    expect(steppedOrder(rows, 1, { direction: -1 })).toBeUndefined();
    expect(steppedOrder(rows, THIRD_ROW_ID, { direction: 1 })).toBeUndefined();
    expect(
      steppedOrder(rows, 1, { direction: -1, jump: true }),
    ).toBeUndefined();
  });

  test("refuses an unknown or missing row", () => {
    expect.hasAssertions();
    expect(
      steppedOrder(rows, MISSING_ROW_ID, { direction: 1 }),
    ).toBeUndefined();
    expect(steppedOrder(rows, undefined, { direction: 1 })).toBeUndefined();
  });
});

describe("dropPlacementAt", (): void => {
  const row = {
    getBoundingClientRect: boundingRect,
  };

  test("puts the line above the row's midpoint and below the rest", () => {
    expect.hasAssertions();
    expect(dropPlacementAt({ clientY: 110 }, row)).toBe("before");
    expect(dropPlacementAt({ clientY: 120 }, row)).toBe("after");
    expect(dropPlacementAt({ clientY: 121 }, row)).toBe("after");
  });
});
