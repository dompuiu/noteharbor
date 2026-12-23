import { act, render } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type imagePreloadModule from "../../src/lib/image-preload";
import imagePreloadSupport from "./image-preload.support";
import runWithSetupModule from "../support/run-with-setup";

const {
  FakeImage,
  PRELOAD_DELAY_MS,
  requireImageModule,
  setupImagePreloadModule,
  setupTimedImagePreload,
} = imagePreloadSupport;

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
  type ImagePreloadModule = typeof imagePreloadModule;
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
