import { describe, expect, test } from "vitest";
import fixturesModule from "../support/fixtures";
import showcaseImagesModule from "../../src/lib/showcase-images";

const {
    firstAvailableNoteImage,
    firstThumbnailNoteImage,
    pickBackImage,
    pickNoteImage,
    versionedImagePath,
  } = showcaseImagesModule,
  { makeImage, makeNote } = fixturesModule,
  note = makeNote({
    images: [
      makeImage({
        localPath: "/api/images/notes/1/front.jpg",
        type: "front",
        variant: "full",
      }),
      makeImage({
        localPath: "/api/images/notes/1/front-thumb.jpg",
        type: "front",
        variant: "thumbnail",
      }),
    ],
    updated_at: "rev-1",
  }),
  makeBackImagesNote = function makeBackImagesNote(): ReturnType<
    typeof makeNote
  > {
    return makeNote({
      images: [
        makeImage({
          localPath: "/api/images/notes/1/back.jpg",
          type: "back",
          variant: "full",
        }),
        makeImage({
          localPath: "/api/images/notes/1/back-thumb.jpg",
          type: "back",
          variant: "thumbnail",
        }),
      ],
      updated_at: "rev-2",
    });
  },
  runBackOnlyFallback = function runBackOnlyFallback(): void {
    const backOnly = makeNote({
      images: [
        makeImage({
          localPath: "/api/images/notes/2/back.jpg",
          type: "back",
          variant: "full",
        }),
      ],
      updated_at: "v1",
    });

    expect(firstAvailableNoteImage(backOnly)).toStrictEqual({
      path: "/api/images/notes/2/back.jpg?v=v1",
      type: "back",
      variant: "full",
    });
  },
  runPickBack = function runPickBack(): void {
    const withBack = makeBackImagesNote();

    expect(pickBackImage(withBack)).toBe(
      "/api/images/notes/1/back-thumb.jpg?v=rev-2",
    );
    expect(pickBackImage(note)).toBe("");
  },
  frontFullBackThumbNote = makeNote({
    images: [
      makeImage({
        localPath: "/api/images/notes/3/front.jpg",
        type: "front",
        variant: "full",
      }),
      makeImage({
        localPath: "/api/images/notes/3/back-thumb.jpg",
        type: "back",
        variant: "thumbnail",
      }),
    ],
    updated_at: "v3",
  }),
  fullScanOnlyNote = makeNote({
    images: [
      makeImage({
        localPath: "/api/images/notes/4/front.jpg",
        type: "front",
        variant: "full",
      }),
    ],
  }),
  expectFrontThumbnail = function expectFrontThumbnail(): void {
    expect(firstThumbnailNoteImage(note)).toStrictEqual({
      path: "/api/images/notes/1/front-thumb.jpg?v=rev-1",
      type: "front",
      variant: "thumbnail",
    });
  },
  expectBackThumbnailFallback = function expectBackThumbnailFallback(): void {
    expect(firstThumbnailNoteImage(frontFullBackThumbNote)).toStrictEqual({
      path: "/api/images/notes/3/back-thumb.jpg?v=v3",
      type: "back",
      variant: "thumbnail",
    });
  },
  expectFullScansSkipped = function expectFullScansSkipped(): void {
    expect(firstThumbnailNoteImage(fullScanOnlyNote)).toBeUndefined();
    expect(firstThumbnailNoteImage(makeNote({ images: [] }))).toBeUndefined();
  };

describe("firstThumbnailNoteImage", () => {
  test("returns the front thumbnail and ignores the full scan", () => {
    expect.hasAssertions();

    expectFrontThumbnail();
  });

  test("falls back to a back thumbnail when no front thumbnail exists", () => {
    expect.hasAssertions();

    expectBackThumbnailFallback();
  });

  test("returns undefined when only full scans exist", () => {
    expect.hasAssertions();

    expectFullScansSkipped();
  });
});

describe("versionedImagePath", () => {
  test("appends the note version to cache-bust", () => {
    expect.hasAssertions();
    expect(versionedImagePath("/api/images/x.jpg", "7")).toBe(
      "/api/images/x.jpg?v=7",
    );
  });

  test("uses & when the path already has a query", () => {
    expect.hasAssertions();
    expect(versionedImagePath("/api/images/x.jpg?a=1", "7")).toBe(
      "/api/images/x.jpg?a=1&v=7",
    );
  });
});

describe("versionedImagePath part 2", () => {
  test("returns an empty string for a missing path", () => {
    expect.hasAssertions();
    expect(versionedImagePath(undefined, "7")).toBe("");
    expect(versionedImagePath("", "7")).toBe("");
  });
});

describe("pickNoteImage", () => {
  test("prefers the thumbnail and falls back to full", () => {
    expect.hasAssertions();
    expect(pickNoteImage(note, "front", "thumbnail")).toBe(
      "/api/images/notes/1/front-thumb.jpg?v=rev-1",
    );
    expect(pickNoteImage(note, "front", "full")).toBe(
      "/api/images/notes/1/front.jpg?v=rev-1",
    );
  });

  test("returns an empty string when the slot is missing", () => {
    expect.hasAssertions();
    expect(pickNoteImage(note, "back")).toBe("");
  });
});

describe("firstAvailableNoteImage", () => {
  test("prefers front thumbnail, then front full, then the back", () => {
    expect.hasAssertions();
    expect(firstAvailableNoteImage(note)).toStrictEqual({
      path: "/api/images/notes/1/front-thumb.jpg?v=rev-1",
      type: "front",
      variant: "thumbnail",
    });
  });
});

describe("firstAvailableNoteImage part 2", () => {
  test("falls back to the back when there is no front", () => {
    expect.hasAssertions();

    runBackOnlyFallback();
  });
});

describe("firstAvailableNoteImage part 3", () => {
  test("returns undefined when the note has no images", () => {
    expect.hasAssertions();
    expect(firstAvailableNoteImage(makeNote({ images: [] }))).toBeUndefined();
  });
});

describe("pickBackImage", () => {
  test("prefers the back thumbnail and falls back to full", () => {
    expect.hasAssertions();

    runPickBack();
  });
});
