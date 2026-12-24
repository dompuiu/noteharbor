import { describe, expect, test } from "vitest";
import imagePreloadSupport from "./image-preload.support";
import runWithSetupModule from "../support/run-with-setup";

const {
    FakeImage,
    NON_STRING_SOURCE,
    requireImage,
    requireImageModule,
    setupImagePreloadModule,
  } = imagePreloadSupport,
  preloadDuplicateSources = function preloadDuplicateSources(): void {
    requireImageModule().preloadImage({
      source: "/api/images/notes/1/front-full.jpg?v=1",
    });
    requireImageModule().preloadImage({
      source: "/api/images/notes/1/front-full.jpg?v=1",
    });
    requireImageModule().preloadImage({
      source: "/api/images/notes/2/front-full.jpg?v=1",
    });
  },
  runPreloadDuplicates = function runPreloadDuplicates(): void {
    preloadDuplicateSources();

    expect(FakeImage.createdImages).toHaveLength(2);
    expect(
      FakeImage.createdImages.map(
        (image: Readonly<InstanceType<typeof FakeImage>>) => image.src,
      ),
    ).toStrictEqual([
      "/api/images/notes/1/front-full.jpg?v=1",
      "/api/images/notes/2/front-full.jpg?v=1",
    ]);
  },
  runDecodeWarm = function runDecodeWarm(): void {
    const source = "/api/images/notes/1/front-full.jpg?v=1",
      image = requireImage(
        requireImageModule().preloadImage({
          decode: true,
          source,
        }),
      );

    expect(image.decodeCalls).toBe(1);

    requireImageModule().preloadImage({ decode: true, source });

    expect(image.decodeCalls).toBe(2);
  };

describe("preloadImage", () => {
  test("starts one speculative load per URL and dedupes repeats", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, runPreloadDuplicates);
  });
});

describe("preloadImage part 2", () => {
  test("marks speculative loads async and low priority", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
      requireImageModule().preloadImage({
        source: "/api/images/notes/1/back-full.jpg?v=1",
      });

      expect(FakeImage.createdImages[0].decoding).toBe("async");
      expect(FakeImage.createdImages[0].fetchPriority).toBe("low");
    });
  });
});

describe("preloadImage part 3", () => {
  test("ignores empty and non-string sources", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
      requireImageModule().preloadImage();
      requireImageModule().preloadImage({ source: "" });
      requireImageModule().preloadImage({
        source: NON_STRING_SOURCE,
      });

      expect(FakeImage.createdImages).toHaveLength(0);
    });
  });
});

describe("preloadImage part 4", () => {
  test("decodes a warmed image in the background when asked", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, runDecodeWarm);
  });
});

describe("preloadImage part 5", () => {
  test("drops a failed speculative load so a later open retries", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
      const source = "/api/images/notes/1/front-full.jpg?v=1";

      requireImageModule().preloadImage({ source });

      expect(FakeImage.createdImages).toHaveLength(1);

      FakeImage.createdImages[0].dispatchEvent(new Event("error"));

      requireImageModule().preloadImage({ source });

      expect(FakeImage.createdImages).toHaveLength(2);
    });
  });
});

describe("getPreloadedImage", () => {
  test("returns the warmed element only for its own cache and URL", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
      const source = "/api/images/notes/1/front-full.jpg?v=1",
        image = requireImageModule().preloadImage({ source });

      expect(requireImageModule().getPreloadedImage({ source })).toBe(image);
      expect(
        requireImageModule().getPreloadedImage({
          cache: "thumbnail",
          source,
        }),
      ).toBeUndefined();
      expect(requireImageModule().getPreloadedImage()).toBeUndefined();
    });
  });
});

describe("preloadImages", () => {
  test("preloads every source once", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
      requireImageModule().preloadImages([
        "/api/images/notes/1/front-thumbnail.jpg?v=1",
        "/api/images/notes/1/back-thumbnail.jpg?v=1",
        "/api/images/notes/1/front-thumbnail.jpg?v=1",
        undefined,
      ]);

      expect(FakeImage.createdImages).toHaveLength(2);
    });
  });
});
