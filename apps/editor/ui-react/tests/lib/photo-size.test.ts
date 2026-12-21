import { describe, expect, test } from "vitest";
import photoSizeModule from "../../src/lib/photo-size";

let { minWidthForPhotoSize, normalizePhotoSize } = photoSizeModule;

const SMALL_MIN_WIDTH = 200,
  MEDIUM_MIN_WIDTH = 320,
  LARGE_MIN_WIDTH = 480;

describe("the showcase photo size", () => {
  test("maps each size to its grid minimum", () => {
    expect.hasAssertions();
    expect(minWidthForPhotoSize("small")).toBe(SMALL_MIN_WIDTH);
    expect(minWidthForPhotoSize("medium")).toBe(MEDIUM_MIN_WIDTH);
    expect(minWidthForPhotoSize("large")).toBe(LARGE_MIN_WIDTH);
  });

  test("falls back to Small for an unknown size", () => {
    expect.hasAssertions();
    expect(normalizePhotoSize("gigantic")).toBe("small");
    expect(minWidthForPhotoSize("gigantic")).toBe(SMALL_MIN_WIDTH);
  });
});
