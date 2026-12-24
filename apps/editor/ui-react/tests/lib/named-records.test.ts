import { describe, expect, test } from "vitest";
import namedRecordsModule from "../../src/lib/named-records";

const { nextFocusIndex, pageRowCount, placeholderSide, showsEmptyRow } =
    namedRecordsModule,
  THIRD_RECORD_ID = 3,
  SAMPLE_RECORD_IDS = [1, 2, THIRD_RECORD_ID],
  PAGE_SIZE = 10,
  RECORD_COUNT = 30,
  LAST_RECORD_ID = RECORD_COUNT,
  PREVIOUS_PAGE_TARGET_INDEX = LAST_RECORD_ID - PAGE_SIZE - 1;

describe("nextFocusIndex", () => {
  test("has nowhere to go in an empty table", () => {
    expect.hasAssertions();
    expect(nextFocusIndex([], undefined, 1)).toBe(-1);
  });

  test("starts at the first row from either direction", () => {
    expect.hasAssertions();
    expect(nextFocusIndex(SAMPLE_RECORD_IDS, undefined, 1)).toBe(0);
    expect(nextFocusIndex(SAMPLE_RECORD_IDS, undefined, -1)).toBe(0);
  });

  test("stops at the ends instead of wrapping", () => {
    expect.hasAssertions();
    expect(nextFocusIndex(SAMPLE_RECORD_IDS, 1, -1)).toBe(0);
    expect(nextFocusIndex(SAMPLE_RECORD_IDS, THIRD_RECORD_ID, 1)).toBe(2);
  });
});

describe("nextFocusIndex part 2", () => {
  test("steps past a page", () => {
    expect.hasAssertions();

    const ids = Array.from({ length: RECORD_COUNT }, (_, index) => index + 1);

    expect(nextFocusIndex(ids, 1, PAGE_SIZE)).toBe(PAGE_SIZE);
    expect(nextFocusIndex(ids, LAST_RECORD_ID, -PAGE_SIZE)).toBe(
      PREVIOUS_PAGE_TARGET_INDEX,
    );
  });
});

describe("pageRowCount", () => {
  test("falls back to a fixed page when the viewport cannot be measured", () => {
    expect.hasAssertions();
    expect(pageRowCount()).toBe(PAGE_SIZE);
  });
});

describe("placeholderSide", () => {
  test("names the edge under the pointer for the hovered row only", () => {
    expect.hasAssertions();

    const target = { placement: "after" as const, recordId: 2 };

    expect(placeholderSide(target, 2)).toBe("after");
    expect(placeholderSide(target, 1)).toBeUndefined();
    expect(placeholderSide(undefined, 2)).toBeUndefined();
  });
});

describe("showsEmptyRow", () => {
  test("shows only when there is nothing else in the table", () => {
    expect.hasAssertions();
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
