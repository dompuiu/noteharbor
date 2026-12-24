import { describe, expect, test } from "vitest";

import extractCatalogNumberFromPmNote from "../../src/lib/pmg-catalog-number";

describe("extractCatalogNumberFromPmNote", () => {
  test("keeps a catalog prefix that follows the region code", () => {
    expect.hasAssertions();
    expect(extractCatalogNumberFromPmNote("ROMM8", "ROM")).toBe("M8");
  });

  test("keeps a digit after the suffix letter", () => {
    expect.hasAssertions();
    expect(extractCatalogNumberFromPmNote("ROM112a1", "ROM")).toBe("112a1");
  });

  test("returns the catalog number with the region removed", () => {
    expect.hasAssertions();
    expect(extractCatalogNumberFromPmNote("ROM19a", "ROM")).toBe("19a");
  });
});

describe("extractCatalogNumberFromPmNote part 2", () => {
  test("strips the region case-insensitively", () => {
    expect.hasAssertions();
    expect(extractCatalogNumberFromPmNote("rom112a1", "rom")).toBe("112a1");
  });

  test("falls back to the digit run when no region is given", () => {
    expect.hasAssertions();
    expect(extractCatalogNumberFromPmNote("ROM112a1")).toBe("112a");
  });

  test("returns undefined for an empty note", () => {
    expect.hasAssertions();
    expect(extractCatalogNumberFromPmNote("", "ROM")).toBeUndefined();
    expect(extractCatalogNumberFromPmNote(undefined, "ROM")).toBeUndefined();
  });
});
