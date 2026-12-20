import { describe, expect, test } from "vitest";
import { getPreviewItems } from "./slideshowPreview";
import { makeNote } from "../test/fixtures";

describe("getPreviewItems", () => {
  test("names a missing image fallback with the note display label", () => {
    expect.hasAssertions();

    const note = makeNote({
      catalog_number: "22a",
      denomination: undefined,
      images: [],
    });

    expect(getPreviewItems(note)).toEqual([
      {
        alt: "22a preview unavailable",
        kind: "missing",
        label: "No image",
        slide: undefined,
        src: undefined,
        thumb: undefined,
      },
    ]);
  });
});
