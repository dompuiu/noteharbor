import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type imagePreloadModule from "./image-preload";

const NON_STRING_SOURCE = 42,
  PRELOAD_DELAY_MS = 200,
  requireImage = function requireImage(
    image: HTMLImageElement | undefined,
  ): FakeImage {
    if (!image) {
      throw new Error("expected a preloaded image");
    }

    return image as unknown as FakeImage;
  },
  registerTestHooks = function registerTestHooks(): void {
    beforeEach(async () => {
      vi.resetModules();
      createdImages = [];
      vi.stubGlobal("Image", FakeImage);
      const imagePreloadNamespace = await import("./image-preload");
      module = imagePreloadNamespace.default;
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });
  };

type ImagePreloadModule = typeof imagePreloadModule;
type PreloadHookOptions = NonNullable<
  Parameters<ImagePreloadModule["useImagePreload"]>[1]
>;

let createdImages: FakeImage[] = [],
  module: ImagePreloadModule;

class FakeImage {
  decodeCalls = 0;
  decoding = "";
  fetchPriority = "";
  src = "";
  onerror: (() => void) | undefined = undefined;

  constructor() {
    createdImages.push(this);
  }

  decode(): Promise<void> {
    this.decodeCalls += 1;
    return Promise.resolve();
  }
}

describe("preloadImage", () => {
  registerTestHooks();

  test("starts one speculative load per URL and dedupes repeats", () => {
    expect.hasAssertions();

    module.preloadImage("/api/images/notes/1/front-full.jpg?v=1");
    module.preloadImage("/api/images/notes/1/front-full.jpg?v=1");
    module.preloadImage("/api/images/notes/2/front-full.jpg?v=1");

    expect(createdImages).toHaveLength(2);
    expect(createdImages.map((image) => image.src)).toStrictEqual([
      "/api/images/notes/1/front-full.jpg?v=1",
      "/api/images/notes/2/front-full.jpg?v=1",
    ]);
  });

  test("marks speculative loads async and low priority", () => {
    expect.hasAssertions();

    module.preloadImage("/api/images/notes/1/back-full.jpg?v=1");

    expect(createdImages[0].decoding).toBe("async");
    expect(createdImages[0].fetchPriority).toBe("low");
  });

  test("ignores empty and non-string sources", () => {
    expect.hasAssertions();

    module.preloadImage(undefined);
    module.preloadImage("");
    module.preloadImage(NON_STRING_SOURCE);

    expect(createdImages).toHaveLength(0);
  });

  test("decodes a warmed image in the background when asked", () => {
    expect.hasAssertions();

    const src = "/api/images/notes/1/front-full.jpg?v=1",
      image = requireImage(module.preloadImage(src, { decode: true }));

    expect(image.decodeCalls).toBe(1);

    module.preloadImage(src, { decode: true });

    expect(image.decodeCalls).toBe(2);
  });

  test("drops a failed speculative load so a later open retries", () => {
    expect.hasAssertions();

    const src = "/api/images/notes/1/front-full.jpg?v=1";

    module.preloadImage(src);

    expect(createdImages).toHaveLength(1);

    createdImages[0].onerror?.();

    module.preloadImage(src);

    expect(createdImages).toHaveLength(2);
  });
});

describe("getPreloadedImage", () => {
  registerTestHooks();

  test("returns the warmed element only for its own cache and URL", () => {
    expect.hasAssertions();

    const src = "/api/images/notes/1/front-full.jpg?v=1",
      image = module.preloadImage(src);

    expect(module.getPreloadedImage(src)).toBe(image);
    expect(
      module.getPreloadedImage(src, { cache: "thumbnail" }),
    ).toBeUndefined();
    expect(module.getPreloadedImage(undefined)).toBeUndefined();
  });
});

describe("preloadImages", () => {
  registerTestHooks();

  test("preloads every source once", () => {
    expect.hasAssertions();

    module.preloadImages([
      "/api/images/notes/1/front-thumbnail.jpg?v=1",
      "/api/images/notes/1/back-thumbnail.jpg?v=1",
      "/api/images/notes/1/front-thumbnail.jpg?v=1",
      undefined,
    ]);

    expect(createdImages).toHaveLength(2);
  });
});

describe("neighbouringImageSources", () => {
  registerTestHooks();

  const items = [
      { src: "/front?v=1" },
      { src: "/back?v=1" },
      { src: "/next-front?v=1" },
      { src: "/next-back?v=1" },
    ],
    lastItemIndex = items.length - 1;

  test("returns the previous and next source, wrapping at both edges", () => {
    expect.hasAssertions();
    expect(module.neighbouringImageSources(items, 0)).toStrictEqual([
      "/back?v=1",
      "/next-back?v=1",
    ]);
    expect(module.neighbouringImageSources(items, lastItemIndex)).toStrictEqual(
      ["/front?v=1", "/next-front?v=1"],
    );
  });

  test("skips a missing source and a neighbour identical to the open image", () => {
    expect.hasAssertions();
    expect(
      module.neighbouringImageSources(
        [{ src: "/only?v=1" }, { src: undefined }, { src: "/only?v=1" }],
        0,
      ),
    ).toStrictEqual([]);
  });

  test("returns nothing for a single image or a missing index", () => {
    expect.hasAssertions();
    expect(
      module.neighbouringImageSources([{ src: "/only" }], 0),
    ).toStrictEqual([]);
    expect(module.neighbouringImageSources(items, -1)).toStrictEqual([]);
  });
});

describe("useImagePreload", () => {
  registerTestHooks();

  const PreloadHarness = function PreloadHarness({
    srcs,
    options,
  }: {
    srcs: string[];
    options?: PreloadHookOptions;
  }) {
    module.useImagePreload(srcs, options);
    return undefined;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", (callback: () => void) =>
      setTimeout(callback, 0),
    );
    vi.stubGlobal("cancelIdleCallback", (handle: number) =>
      clearTimeout(handle),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("a delayed preload waits before starting a speculative load", () => {
    expect.hasAssertions();

    render(
      <PreloadHarness
        srcs={["/api/images/notes/1/front-full.jpg?v=1"]}
        options={{ delay: PRELOAD_DELAY_MS }}
      />,
    );

    expect(createdImages).toHaveLength(0);

    act(() => {
      vi.advanceTimersByTime(PRELOAD_DELAY_MS - 1);
    });

    expect(createdImages).toHaveLength(0);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(createdImages).toHaveLength(1);
  });

  test("passes the requested priority to the speculative load", () => {
    expect.hasAssertions();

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

    expect(createdImages[0].fetchPriority).toBe("high");
  });
});
