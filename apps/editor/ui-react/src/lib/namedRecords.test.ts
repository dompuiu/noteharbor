import { describe, expect, test } from "vitest";
import {
  nextFocusIndex,
  pageRowCount,
  placeholderSide,
  showsEmptyRow,
} from "./namedRecords";

const THIRD_RECORD_ID = 3;
const SAMPLE_RECORD_IDS = [1, 2, THIRD_RECORD_ID];
const PAGE_SIZE = 10;
const RECORD_COUNT = 30;
const LAST_RECORD_ID = RECORD_COUNT;
const PREVIOUS_PAGE_TARGET_INDEX = LAST_RECORD_ID - PAGE_SIZE - 1;

describe("nextFocusIndex", () => {
  test("has nowhere to go in an empty table", () => {
    expect(nextFocusIndex([], null, 1)).toBe(-1);
  });

  test("starts at the first row from either direction", () => {
    expect(nextFocusIndex(SAMPLE_RECORD_IDS, null, 1)).toBe(0);
    expect(nextFocusIndex(SAMPLE_RECORD_IDS, null, -1)).toBe(0);
  });

  test("stops at the ends instead of wrapping", () => {
    expect(nextFocusIndex(SAMPLE_RECORD_IDS, 1, -1)).toBe(0);
    expect(nextFocusIndex(SAMPLE_RECORD_IDS, THIRD_RECORD_ID, 1)).toBe(2);
  });

  test("steps past a page", () => {
    const ids = Array.from({ length: RECORD_COUNT }, (_, index) => index + 1);

    expect(nextFocusIndex(ids, 1, PAGE_SIZE)).toBe(PAGE_SIZE);
    expect(nextFocusIndex(ids, LAST_RECORD_ID, -PAGE_SIZE)).toBe(
      PREVIOUS_PAGE_TARGET_INDEX,
    );
  });
});

describe("pageRowCount", () => {
  test("falls back to a fixed page when the viewport cannot be measured", () => {
    expect(pageRowCount(null)).toBe(PAGE_SIZE);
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
