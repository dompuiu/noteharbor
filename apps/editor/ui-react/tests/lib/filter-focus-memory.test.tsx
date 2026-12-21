import { describe, expect, test } from "vitest";
import shouldHandOffToFilters from "../../src/lib/filter-focus-memory";

describe("shouldHandOffToFilters", () => {
  const rowElement = document.createElement("input"),
    base = {
      activeElement: rowElement,
      currentIndex: 0,
      offset: -1,
      rowElement,
    };

  test("hands off going up from the focused first row", () => {
    expect.hasAssertions();
    expect(shouldHandOffToFilters(base)).toBe(true);
  });

  test("stays in the rows when moving down", () => {
    expect.hasAssertions();
    expect(shouldHandOffToFilters({ ...base, offset: 1 })).toBe(false);
  });

  test("stays in the rows from any row below the first", () => {
    expect.hasAssertions();
    expect(shouldHandOffToFilters({ ...base, currentIndex: 2 })).toBe(false);
  });

  test("stays in the rows when no row is focused", () => {
    expect.hasAssertions();
    expect(
      shouldHandOffToFilters({
        ...base,
        currentIndex: -1,
        rowElement: undefined,
      }),
    ).toBe(false);
  });

  test("stays in the rows when focus moved off the first row", () => {
    expect.hasAssertions();
    expect(
      shouldHandOffToFilters({
        ...base,
        activeElement: document.createElement("button"),
      }),
    ).toBe(false);
  });
});
