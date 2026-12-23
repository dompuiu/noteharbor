import { describe, expect, test, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import imagePopoverLoadingSupport from "./image-popover.loading.support";
import imagePopoverSupport from "./image-popover.support";
import imagePreloadModule from "../../src/lib/image-preload";
import runWithSetupModule from "../support/run-with-setup";
import testWindow from "../support/window";

const {
    BACK_1,
    CACHED_IMAGE_WIDTH,
    FRONT_1,
    FRONT_2,
    FRONT_3,
    finishDecode,
    fullImage,
    imageWrap,
    optionalThumbImage,
    popover,
    setupTest,
  } = imagePopoverSupport,
  {
    exerciseArrowRelease,
    exerciseHeldFullPlate,
    exerciseHeldKeyRepeat,
    exerciseLateImageError,
    expectWarmingThumbOnly,
    finishHeldFullPlate,
  } = imagePopoverLoadingSupport,
  { preloadImage } = imagePreloadModule;

// Off-screen decodes stay pending until the test settles them by source.

describe("image popover image loading", () => {
  describe("thumbnail while decoding", () => {
    test("shows the thumbnail on first open until the full image is decoded", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        render(popover());
        expectWarmingThumbOnly();

        await finishDecode(FRONT_1);

        expect(fullImage()).toHaveAttribute("src", FRONT_1);
        expect(optionalThumbImage()).toBeNull();
        expect(imageWrap()).not.toHaveClass(
          "image-popover-image-wrap--warming",
        );
        expect(document.querySelector(".image-loading-spinner")).toBeNull();
      });
    });

    test("does not paint a thumbnail when it is the full image", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        render(popover({ thumb: FRONT_1 }));

        expect(optionalThumbImage()).toBeNull();
      });
    });

    test("shows the next thumbnail while the previous full plate is held", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { rerender } = render(popover());
        await finishDecode(FRONT_1);
        {
          const element = fullImage();

          exerciseHeldFullPlate(rerender, element);
          await finishHeldFullPlate(element);
        }

        expect(optionalThumbImage()).toBeNull();
        expect(imageWrap()).not.toHaveClass(
          "image-popover-image-wrap--warming",
        );
      });
    });
  });

  test("keeps showing images that finish while the user is still moving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = render(popover());
      await finishDecode(FRONT_1);

      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
      rerender(popover({ src: FRONT_2 }));
      rerender(popover({ src: FRONT_3 }));
      await finishDecode(FRONT_2);

      expect(fullImage()).toHaveAttribute("src", FRONT_2);

      await finishDecode(FRONT_3);

      expect(fullImage()).toHaveAttribute("src", FRONT_3);
    });
  });

  test("never steps back to an older image that finishes late", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = render(popover());
      await finishDecode(FRONT_1);

      rerender(popover({ src: FRONT_2 }));
      rerender(popover({ src: FRONT_3 }));
      await finishDecode(FRONT_3);
      await finishDecode(FRONT_2);

      expect(fullImage()).toHaveAttribute("src", FRONT_3);
    });
  });

  test("drops images still decoding when the arrow key is released", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = render(popover());
      await finishDecode(FRONT_1);
      await exerciseArrowRelease(rerender);
    });
  });

  test("holds key repeats until the current image is decoded", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onNext = vi.fn<() => void>(),
        { rerender } = render(popover({ onNext }));
      await finishDecode(FRONT_1);
      await exerciseHeldKeyRepeat(rerender, onNext);
    });
  });

  test("shows a cached full image straight away", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { prototype } = HTMLImageElement,
        completeSpy = vi
          .spyOn(prototype, "complete", "get")
          .mockReturnValue(true),
        widthSpy = vi
          .spyOn(prototype, "naturalWidth", "get")
          .mockReturnValue(CACHED_IMAGE_WIDTH);

      try {
        render(popover());

        expect(fullImage()).toHaveAttribute("src", FRONT_1);
        expect(optionalThumbImage()).toBeNull();
      } finally {
        completeSpy.mockRestore();
        widthSpy.mockRestore();
      }
    });
  });

  test("a late error from the previous page does not mark the new image missing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = render(popover());
      await finishDecode(FRONT_1);
      exerciseLateImageError(rerender);

      expect(document.querySelector(".image-popover-empty-state")).toBeNull();
      expect(
        document.querySelector('.image-popover-announcer[role="status"]'),
      ).not.toHaveTextContent("image unavailable");

      await finishDecode(BACK_1);

      expect(fullImage()).toHaveAttribute("src", BACK_1);
      expect(document.querySelector(".image-popover-empty-state")).toBeNull();
    });
  });

  test("reuses a warmed full image instead of probing it again", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const source = "/api/images/notes/9/front-full.jpg?v=1",
        warmed = preloadImage({ source });
      Object.defineProperties(warmed, {
        complete: {
          configurable: true,
          value: true,
        },
        naturalWidth: {
          configurable: true,
          value: 900,
        },
      });

      render(
        popover({
          src: source,
          thumb: "/api/images/notes/9/front-thumbnail.jpg?v=1",
        }),
      );

      expect(fullImage()).toHaveAttribute("src", source);
      expect(optionalThumbImage()).toBeNull();
    });
  });
});
