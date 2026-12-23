import { describe, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import imagePopoverSupport from "./image-popover.support";
import imagePopoverZoomFitSupport from "./image-popover.zoom-fit.support";
import imagePopoverZoomLadderSupport from "./image-popover.zoom-ladder.support";
import runWithSetupModule from "../support/run-with-setup";
import testWindow from "../support/window";

const {
    BACK_1,
    FRONT_1,
    FRONT_3,
    THUMB_3,
    finishDecode,
    fullImage,
    imageWrap,
    measureImageBox,
    measurePopoverWrap,
    measureStandardPlate,
    popover,
    setupTest,
    zoomButton,
  } = imagePopoverSupport,
  {
    exerciseActualSizeStaysInWell,
    exerciseBackFaceClamp,
    exerciseFaceRemeasure,
    exerciseFaceSwitchKeepsZoom,
    exerciseLadderAfterClamp,
    exerciseZoomInKeepsFitWell,
    exerciseZoomOutBeforeDecode,
    expectBackFaceClamped,
    expectFitClearsWell,
    expectFitControls,
    setupZoomedMeasurement,
  } = imagePopoverZoomFitSupport,
  {
    exerciseActualSizeStop,
    exerciseDoubleClickZoom,
    exerciseZoomInAndFit,
    expectActualSizeStopMarked,
  } = imagePopoverZoomLadderSupport;

describe("image popover zoom", () => {
  test("keeps Fit enabled and pressed while the image sits at fit", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      render(popover());
      await finishDecode(FRONT_1);
      measureStandardPlate(fullImage());
      expectFitControls();
    });
  });

  test("keeps the zoom across a note's faces and resets on another note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = render(popover());
      await finishDecode(FRONT_1);
      await exerciseFaceSwitchKeepsZoom(rerender);

      // Another note starts again at Fit.
      rerender(
        popover({
          noteKey: 2,
          src: FRONT_3,
          thumb: THUMB_3,
        }),
      );
      await finishDecode(FRONT_3);

      expect(fullImage()).toHaveAttribute("src", FRONT_3);
      expect(fullImage().style.width).toBe("");
      expect(screen.getByRole("button", { name: "Fit" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  });

  test("keeps the room and the plate at the fit size while zoomed", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      render(popover());
      await finishDecode(FRONT_1);

      expect(imageWrap().style.height).toBe("");

      const image = exerciseZoomInKeepsFitWell();

      exerciseActualSizeStaysInWell();
      expectFitClearsWell(image);
    });
  });

  test("measures a zoomed fit without repainting the well", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      render(popover());
      await finishDecode(FRONT_1);
      const image = fullImage();

      setupZoomedMeasurement(image);
      fireEvent.click(screen.getByRole("button", { name: "Fit" }));
      fireEvent.load(image);

      expect(imageWrap()).not.toHaveClass("image-popover-image-wrap--zoomed");
      expect(imageWrap().style.height).toBe("");
    });
  });

  test("re-measures the next face's fit before stepping the ladder", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = render(popover());
      await finishDecode(FRONT_1);
      {
        const image = await exerciseFaceRemeasure(rerender);

        expect(image.style.width).toBe("312.5px");
        expect(image.style.height).toBe("312.5px");
        expect(imageWrap()).toHaveClass("image-popover-image-wrap--zoomed");

        fireEvent.click(zoomButton("Zoom in"));

        expect(image.style.width).toBe("375px");
      }
    });
  });

  test("clamps the retained zoom up to a larger face's fit instead of resetting", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = render(popover());
      await finishDecode(FRONT_1);
      {
        const image = await exerciseBackFaceClamp(rerender);

        expectBackFaceClamped(image);
        exerciseLadderAfterClamp(image);
      }
    });
  });

  test("steps a retained zoom back while the next scan is still loading", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { rerender } = render(popover());
      await finishDecode(FRONT_1);
      await exerciseZoomOutBeforeDecode(rerender);

      expect(screen.getByRole("button", { name: "Fit" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      await finishDecode(BACK_1);

      expect(fullImage()).toHaveAttribute("src", BACK_1);
      expect(fullImage().style.width).toBe("");
    });
  });

  test("a same-note Home jump keeps the zoom", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      render(popover({ onPreviewStart: () => true }));

      await finishDecode(FRONT_1);

      measureImageBox(fullImage(), {
        fitHeight: 250,
        fitWidth: 500,
        naturalHeight: 1000,
        naturalWidth: 2000,
      });
      measurePopoverWrap({ height: 600, width: 800 });

      fireEvent.click(zoomButton("Zoom in"));

      expect(fullImage().style.width).toBe("625px");

      fireEvent.keyDown(testWindow, { key: "Home" });

      expect(fullImage().style.width).toBe("625px");
    });
  });

  test("steps from the fitted size and marks the 1:1 stop", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      render(popover());
      await finishDecode(FRONT_1);
      const image = exerciseZoomInAndFit();

      exerciseActualSizeStop(image);
      expectActualSizeStopMarked();
    });
  });

  test("centres the double-clicked point on the first zoom", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      render(popover());
      await finishDecode(FRONT_1);
      exerciseDoubleClickZoom();
    });
  });
});
