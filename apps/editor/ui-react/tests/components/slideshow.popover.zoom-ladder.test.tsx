import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import imagePopoverSupport from "./image-popover.support";
import imagePopoverZoomLadderSupport from "./image-popover.zoom-ladder.support";
import runWithSetupModule from "../support/run-with-setup";
import testWindow from "../support/window";

const {
    FRONT_1,
    finishDecode,
    fullImage,
    measureImageBox,
    measurePopoverWrap,
    overlay,
    popover,
    setupTest,
    zoomButton,
    zoomLevel,
  } = imagePopoverSupport,
  {
    exerciseActualSizeRefusesWhenFitted,
    exerciseScrimUnwindsZoom,
    exerciseWheelZoom,
    exerciseZoomPastActualSize,
    expectActualSizeStopAvailableAgain,
    setupAlreadyFittedPlate,
    setupTallPlate,
  } = imagePopoverZoomLadderSupport,
  measureZoomedImage = function measureZoomedImage(
    image: LockedHTMLImageElement,
  ): void {
    measureImageBox(image, {
      fitHeight: 250,
      fitWidth: 500,
      naturalHeight: 1000,
      naturalWidth: 2000,
    });
    measurePopoverWrap({ height: 600, width: 800 });
  },
  fittedPlateScenario = async function fittedPlateScenario(): Promise<void> {
    render(popover());
    await finishDecode(FRONT_1);
    const image = setupAlreadyFittedPlate();

    exerciseActualSizeRefusesWhenFitted(image);
    exerciseZoomPastActualSize(image);
    expectActualSizeStopAvailableAgain();

    expect(image.style.width).toBe("");
    expect(zoomLevel()).toHaveTextContent("100%");
  },
  wheelEscapeScenario = async function wheelEscapeScenario(): Promise<void> {
    const onClose = vi.fn<() => void>();

    render(popover({ onClose }));
    await finishDecode(FRONT_1);
    exerciseWheelZoom();

    expect(zoomLevel()).toHaveTextContent("25%");
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(testWindow, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
  },
  wheelCancelScenario = async function wheelCancelScenario(): Promise<void> {
    render(popover());
    await finishDecode(FRONT_1);

    const image = fullImage();

    measureZoomedImage(image);
    // `dispatchEvent` returns false only when a listener prevented the default;
    // React's delegated wheel listener is passive, so it cannot.
    {
      const notCanceled = fireEvent.wheel(image, {
        clientX: 400,
        clientY: 300,
        deltaY: -100,
      });

      expect(notCanceled).toBe(false);
    }
  },
  actualSizeStopScenario =
    async function actualSizeStopScenario(): Promise<void> {
      render(popover());
      await finishDecode(FRONT_1);
      const image = setupTallPlate();

      fireEvent.click(screen.getByRole("button", { name: "1:1" }));

      expect(image.style.width).toBe("5000px");
      expect(zoomButton("Zoom in")).toBeDisabled();

      // At the 1:1 stop (100%) the ladder's top rung (4x fit, 80%) is below the
      // Current scale; a further zoom-in must hold still rather than step
      // Backwards.
      fireEvent.keyDown(testWindow, { key: "+" });

      expect(image.style.width).toBe("5000px");
      expect(zoomLevel()).toHaveTextContent("100%");
    },
  scrimScenario = async function scrimScenario(): Promise<void> {
    const onClose = vi.fn<() => void>();

    render(popover({ onClose }));
    await finishDecode(FRONT_1);
    exerciseScrimUnwindsZoom(onClose);

    fireEvent.click(overlay());

    expect(onClose).toHaveBeenCalledTimes(1);
  },
  registerLadderFitsTests = function registerLadderFitsTests(): void {
    test("does not shrink a scan that already fits the plate", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, fittedPlateScenario);
    });

    test("wheel zooms in, and Escape unwinds the zoom before closing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, wheelEscapeScenario);
    });

    test("a wheel zoom cancels the wheel event so the overlay stays put", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, wheelCancelScenario);
    });
  },
  registerLadderStopTests = function registerLadderStopTests(): void {
    test("keeps 1:1 as the top stop when the ladder ends below it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, actualSizeStopScenario);
    });

    test("the scrim steps back to Fit before it closes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, scrimScenario);
    });
  };

describe("image popover zoom", () => {
  registerLadderFitsTests();
  registerLadderStopTests();
});
