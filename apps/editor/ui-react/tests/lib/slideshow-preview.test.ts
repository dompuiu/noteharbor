import { describe, expect, test } from "vitest";
import fixturesModule from "../support/fixtures";
import slideshowPreviewModule from "../../src/lib/slideshow-preview";

const { getPreviewItems } = slideshowPreviewModule,
  { makeNote } = fixturesModule,
  makeMissingNote = function makeMissingNote(): ReturnType<typeof makeNote> {
    return makeNote({
      catalog_number: "22a",
      denomination: undefined,
      images: [],
    });
  };

describe("getPreviewItems", () => {
  test("names a missing image fallback with the note display label", () => {
    expect.hasAssertions();

    expect(getPreviewItems(makeMissingNote())).toStrictEqual([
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
