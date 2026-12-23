import { act, render } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type imagePreloadModule from "../../src/lib/image-preload";
import runWithSetupModule from "../support/run-with-setup";

type ImagePreloadModule = typeof imagePreloadModule;

class FakeImage extends EventTarget {
  public static createdImages: FakeImage[] = [];
  public decodeCalls = 0;
  public decoding = "";
  public fetchPriority = "";
  public src = "";

  public constructor() {
    super();
    FakeImage.createdImages.push(this);
  }

  public async decode(): Promise<void> {
    this.decodeCalls += 1;
    await Promise.resolve();
  }
}

const imagePreloadTestState: { module?: ImagePreloadModule } = {},
  requireImageModule = function requireImageModule(): ImagePreloadModule {
    if (!imagePreloadTestState.module) {
      throw new TypeError("preload module is not loaded");
    }
    return imagePreloadTestState.module;
  },
  NON_STRING_SOURCE = 42,
  PRELOAD_DELAY_MS = 200,
  requireImage = function requireImage(
    image: LockedHTMLImageElement | undefined,
  ): FakeImage {
    if (!(image instanceof FakeImage)) {
      throw new TypeError("expected a preloaded image");
    }

    return image;
  },
  setupImagePreloadModule =
    async function setupImagePreloadModule(): Promise<void> {
      vi.resetModules();
      FakeImage.createdImages = [];
      vi.stubGlobal("Image", FakeImage);
      const imagePreloadNamespace = await import("../../src/lib/image-preload");
      imagePreloadTestState.module = imagePreloadNamespace.default;
    },
  setupTimedImagePreload =
    async function setupTimedImagePreload(): Promise<void> {
      await setupImagePreloadModule();
      vi.useFakeTimers();
      vi.stubGlobal("requestIdleCallback", (callback: () => void) =>
        setTimeout(callback, 0),
      );
      vi.stubGlobal("cancelIdleCallback", (handle: number) => {
        clearTimeout(handle);
      });
    };

describe("preloadImage", () => {
  test("starts one speculative load per URL and dedupes repeats", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
      requireImageModule().preloadImage({
        source: "/api/images/notes/1/front-full.jpg?v=1",
      });
      requireImageModule().preloadImage({
        source: "/api/images/notes/1/front-full.jpg?v=1",
      });
      requireImageModule().preloadImage({
        source: "/api/images/notes/2/front-full.jpg?v=1",
      });

      expect(FakeImage.createdImages).toHaveLength(2);
      expect(
        FakeImage.createdImages.map((image: Readonly<FakeImage>) => image.src),
      ).toStrictEqual([
        "/api/images/notes/1/front-full.jpg?v=1",
        "/api/images/notes/2/front-full.jpg?v=1",
      ]);
    });
  });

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

  test("decodes a warmed image in the background when asked", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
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
    });
  });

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

describe("neighbouringImageSources", () => {
  const items = [
      { src: "/front?v=1" },
      { src: "/back?v=1" },
      { src: "/next-front?v=1" },
      { src: "/next-back?v=1" },
    ],
    lastItemIndex = items.length - 1;

  test("returns the previous and next source, wrapping at both edges", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
      expect(
        requireImageModule().neighbouringImageSources(items, 0),
      ).toStrictEqual(["/back?v=1", "/next-back?v=1"]);
      expect(
        requireImageModule().neighbouringImageSources(items, lastItemIndex),
      ).toStrictEqual(["/front?v=1", "/next-front?v=1"]);
    });
  });

  test("skips a missing source and a neighbour identical to the open image", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
      expect(
        requireImageModule().neighbouringImageSources(
          [{ src: "/only?v=1" }, { src: undefined }, { src: "/only?v=1" }],
          0,
        ),
      ).toStrictEqual([]);
    });
  });

  test("returns nothing for a single image or a missing index", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupImagePreloadModule, () => {
      expect(
        requireImageModule().neighbouringImageSources([{ src: "/only" }], 0),
      ).toStrictEqual([]);
      expect(
        requireImageModule().neighbouringImageSources(items, -1),
      ).toStrictEqual([]);
    });
  });
});

describe("useImagePreload", () => {
  type PreloadHookOptions = NonNullable<
    Parameters<ImagePreloadModule["useImagePreload"]>[1]
  >;
  const PreloadHarness = function PreloadHarness({
    srcs,
    options,
  }: {
    readonly srcs: readonly string[];
    readonly options?: PreloadHookOptions;
  }): undefined {
    requireImageModule().useImagePreload(srcs, options);
  };

  test("a delayed preload waits before starting a speculative load", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTimedImagePreload, () => {
      render(
        <PreloadHarness
          srcs={["/api/images/notes/1/front-full.jpg?v=1"]}
          options={{ delay: PRELOAD_DELAY_MS }}
        />,
      );

      expect(FakeImage.createdImages).toHaveLength(0);

      act(() => {
        vi.advanceTimersByTime(PRELOAD_DELAY_MS - 1);
      });

      expect(FakeImage.createdImages).toHaveLength(0);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(FakeImage.createdImages).toHaveLength(1);
    });
  });

  test("passes the requested priority to the speculative load", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTimedImagePreload, () => {
      render(
        <PreloadHarness
          srcs={["/api/images/notes/1/front-full.jpg?v=1"]}
          options={{ priority: "high" }}
        />,
      );

      act(() => {
        vi.advanceTimersByTime(1);
      });
      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(FakeImage.createdImages[0].fetchPriority).toBe("high");
    });
  });
});
