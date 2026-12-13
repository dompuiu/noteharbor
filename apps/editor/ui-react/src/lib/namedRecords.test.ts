import { describe, expect, test } from "vitest";
import {
  nextFocusIndex,
  pageRowCount,
  placeholderSide,
  showsEmptyRow,
} from "./namedRecords";

describe("nextFocusIndex", () => {
  test("has nowhere to go in an empty table", () => {
    expect(nextFocusIndex([], null, 1)).toBe(-1);
  });

  test("starts at the first row from either direction", () => {
    expect(nextFocusIndex([1, 2, 3], null, 1)).toBe(0);
    expect(nextFocusIndex([1, 2, 3], null, -1)).toBe(0);
  });

  test("stops at the ends instead of wrapping", () => {
    expect(nextFocusIndex([1, 2, 3], 1, -1)).toBe(0);
    expect(nextFocusIndex([1, 2, 3], 3, 1)).toBe(2);
  });

  test("steps past a page", () => {
    const ids = Array.from({ length: 30 }, (_, index) => index + 1);

    expect(nextFocusIndex(ids, 1, 10)).toBe(10);
    expect(nextFocusIndex(ids, 30, -10)).toBe(19);
  });
});

describe("pageRowCount", () => {
  test("falls back to a fixed page when the viewport cannot be measured", () => {
    expect(pageRowCount(null)).toBe(10);
  });
});

describe("placeholderSide", () => {
  test("names the edge under the pointer for the hovered row only", () => {
    const target = { recordId: 2, placement: "after" as const };

    expect(placeholderSide(target, 2)).toBe("after");
    expect(placeholderSide(target, 1)).toBeNull();
    expect(placeholderSide(null, 2)).toBeNull();
  });
});

describe("showsEmptyRow", () => {
  test("shows only when there is nothing else in the table", () => {
    expect(showsEmptyRow({ count: 0, isAdding: false, loading: false })).toBe(
      true,
    );
    expect(showsEmptyRow({ count: 0, isAdding: true, loading: false })).toBe(
      false,
    );
    expect(showsEmptyRow({ count: 0, isAdding: false, loading: true })).toBe(
      false,
    );
    expect(showsEmptyRow({ count: 2, isAdding: false, loading: false })).toBe(
      false,
    );
  });
});
