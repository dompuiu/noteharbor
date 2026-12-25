import { fireEvent, type render, screen } from "@testing-library/react";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";
import imagePopoverSupport from "./image-popover.support";

const {
    BACK_1,
    BACK_THUMB_1,
    box,
    finishDecode,
    fullImage,
    imageWrap,
    measureImageBox,
    measurePopoverWrap,
    measureStandardPlate,
    popover,
    zoomButton,
    zoomLevel,
  } = imagePopoverSupport,
  expectFitControls = function expectFitControls(): void {
    const fit = screen.getByRole("button", { name: "Fit" });

    // The active option is a choice, not a disabled state.
    expect(fit).toBeEnabled();
    expect(fit).toHaveAttribute("aria-pressed", "true");

    {
      const actualSize = screen.getByRole("button", { name: "1:1" });

      expect(actualSize).toBeEnabled();
      expect(actualSize).toHaveAttribute(
        "title",
        "Show the image at one image pixel per screen pixel",
      );
    }
  },
  exerciseFaceSwitchKeepsZoom = async function exerciseFaceSwitchKeepsZoom(
    rerender: ReturnType<typeof render>["rerender"],
  ): Promise<void> {
    const image = fullImage();
    measureStandardPlate(image);
    fireEvent.click(zoomButton("Zoom in"));

    expect(fullImage().style.width).toBe("625px");

    rerender(popover({ src: BACK_1, thumb: BACK_THUMB_1 }));
    await finishDecode(BACK_1);

    expect(fullImage()).toHaveAttribute("src", BACK_1);
    expect(fullImage().style.width).toBe("625px");
  },
  exerciseZoomInKeepsFitWell =
    function exerciseZoomInKeepsFitWell(): HTMLImageElement {
      const image = fullImage();
      measureStandardPlate(image);
      fireEvent.click(zoomButton("Zoom in"));
      // Once the well is pinned, the room it gives the plate is the fit box.
      measurePopoverWrap({ height: 250, width: 800 });

      // The ladder crops inside the well the reader already sees: the well keeps
      // The fit height instead of stretching to the room.
      expect(imageWrap().style.height).toBe("250px");
      expect(imageWrap()).toHaveClass("image-popover-image-wrap--zoomed");
      expect(image.style.position).toBe("absolute");
      expect(image.style.maxWidth).toBe("none");
      expect(image.style.maxHeight).toBe("none");

      return image;
    },
  exerciseActualSizeStaysInWell =
    function exerciseActualSizeStaysInWell(): void {
      const image = fullImage();
      fireEvent.click(screen.getByRole("button", { name: "1:1" }));
      measurePopoverWrap({ height: 250, width: 800 });

      // The reported bug: pressing 1:1 grew the panel. It now paints the scan at
      // Its own pixels inside the same well.
      expect(imageWrap().style.height).toBe("250px");
      expect(image.style.width).toBe("2000px");
      expect(image.style.height).toBe("1000px");
      expect(zoomLevel()).toHaveTextContent("100%");
    },
  expectFitClearsWell = function expectFitClearsWell(
    image: LockedHTMLImageElement,
  ): void {
    fireEvent.click(screen.getByRole("button", { name: "Fit" }));

    expect(imageWrap().style.height).toBe("");
    expect(imageWrap()).not.toHaveClass("image-popover-image-wrap--zoomed");
    expect(image.style.position).toBe("");
  },
  expectMatMeasurements = function expectMatMeasurements(): void {
    expect(
      imageWrap().style.getPropertyValue("--image-popover-fit-width"),
    ).toBe("500px");
    expect(
      imageWrap().style.getPropertyValue("--image-popover-fit-height"),
    ).toBe("250px");
  },
  setupZoomedMeasurement = function setupZoomedMeasurement(
    image: LockedHTMLImageElement,
  ): void {
    measureStandardPlate(image);
    fireEvent.click(zoomButton("Zoom in"));
    measurePopoverWrap({ height: 250, width: 800 });

    let readClass = "",
      readStyle: string | null = "";
    Reflect.set(image, "getBoundingClientRect", () => {
      readClass = imageWrap().className;
      readStyle = image.getAttribute("style");
      return box({ height: 250, width: 500 });
    });
    fireEvent.load(domTypeGuards.requireElement(image));

    expect(readClass).toContain("image-popover-image-wrap--zoomed");
    expect(readStyle).toBeNull();
    expect(image.getAttribute("style")).toContain("width: 625px");
  },
  exerciseFaceRemeasure = async function exerciseFaceRemeasure(
    rerender: ReturnType<typeof render>["rerender"],
  ): Promise<HTMLImageElement> {
    const image = fullImage();
    measureStandardPlate(image);
    fireEvent.click(zoomButton("Zoom in"));

    expect(image.style.width).toBe("625px");

    rerender(popover({ src: BACK_1, thumb: BACK_THUMB_1 }));
    await finishDecode(BACK_1);
    measureImageBox(image, {
      fitHeight: 250,
      fitWidth: 250,
      naturalHeight: 1000,
      naturalWidth: 1000,
    });
    return image;
  },
  exerciseBackFaceClamp = async function exerciseBackFaceClamp(
    rerender: ReturnType<typeof render>["rerender"],
  ): Promise<HTMLImageElement> {
    const image = fullImage();
    measureStandardPlate(image);
    fireEvent.click(zoomButton("Zoom in"));

    expect(image.style.width).toBe("625px");

    rerender(popover({ src: BACK_1, thumb: BACK_THUMB_1 }));
    await finishDecode(BACK_1);
    measureImageBox(image, {
      fitHeight: 800,
      fitWidth: 800,
      naturalHeight: 1000,
      naturalWidth: 1000,
    });
    return image;
  },
  expectBackFaceClamped = function expectBackFaceClamped(
    image: LockedHTMLImageElement,
  ): void {
    expect(image.style.width).toBe("800px");
    expect(image.style.height).toBe("800px");
    expect(imageWrap()).toHaveClass("image-popover-image-wrap--zoomed");
    expect(zoomLevel()).toHaveTextContent("80%");
    expect(screen.getByRole("button", { name: "Fit" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  },
  exerciseLadderAfterClamp = function exerciseLadderAfterClamp(
    image: LockedHTMLImageElement,
  ): void {
    // The ladder now steps from the back's own fit.
    fireEvent.click(zoomButton("Zoom in"));

    expect(image.style.width).toBe("1000px");
    expect(zoomLevel()).toHaveTextContent("100%");
  },
  exerciseZoomOutBeforeDecode = async function exerciseZoomOutBeforeDecode(
    rerender: ReturnType<typeof render>["rerender"],
  ): Promise<void> {
    await Promise.resolve();
    const image = fullImage();
    measureStandardPlate(image);
    fireEvent.click(zoomButton("Zoom in"));

    expect(image.style.width).toBe("625px");

    rerender(popover({ src: BACK_1, thumb: BACK_THUMB_1 }));

    expect(zoomButton("Zoom out")).toBeEnabled();

    fireEvent.click(zoomButton("Zoom out"));

    expect(image.style.width).toBe("");

    return;
  },
  imagePopoverZoomFitSupport = {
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
    expectMatMeasurements,
    setupZoomedMeasurement,
  };

export default imagePopoverZoomFitSupport;
