import { fireEvent, screen } from "@testing-library/react";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";
import imagePopoverSupport from "./image-popover.support";
import testWindow from "../support/window";

const {
    fullImage,
    measureImageBox,
    measurePopoverWrap,
    measureStandardPlate,
    overlay,
    zoomButton,
    zoomLevel,
  } = imagePopoverSupport,
  expectCloseShortcut = function expectCloseShortcut(shortcut: string): void {
    expect(
      screen.getByRole("button", { name: "Close preview" }),
    ).toHaveAttribute("data-shortcut", shortcut);
  },
  expectImageZoom = function expectImageZoom(
    image: LockedHTMLImageElement,
    width: string,
    level: string,
  ): void {
    expect(image.style.width).toBe(width);
    expect(zoomLevel()).toHaveTextContent(level);
  },
  wheelZoom = function wheelZoom(image: LockedHTMLImageElement): void {
    fireEvent.wheel(domTypeGuards.requireElement(image), {
      clientX: 400,
      clientY: 300,
      deltaY: -100,
    });
  },
  exerciseZoomInAndFit = function exerciseZoomInAndFit(): HTMLImageElement {
    const image = fullImage();
    measureStandardPlate(image);

    // The first press is 1.25x the fitted plate (625px), not the 2000px
    // 1:1 stop.
    fireEvent.click(zoomButton("Zoom in"));

    expect(image.style.width).toBe("625px");
    expect(image.style.height).toBe("312.5px");
    expect(zoomLevel()).toHaveTextContent("31%");

    fireEvent.click(screen.getByRole("button", { name: "Fit" }));

    expect(image.style.width).toBe("");
    expect(zoomLevel()).toHaveTextContent("25%");

    return image;
  },
  exerciseActualSizeStop = function exerciseActualSizeStop(
    image: LockedHTMLImageElement,
  ): void {
    fireEvent.click(screen.getByRole("button", { name: "1:1" }));

    expect(image.style.width).toBe("2000px");
    expect(image.style.height).toBe("1000px");
    expect(zoomLevel()).toHaveTextContent("100%");
  },
  expectActualSizeStopMarked = function expectActualSizeStopMarked(): void {
    expect(screen.getByRole("button", { name: "1:1" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Fit" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // The pressed segment says 1:1, so the readout stays a percent.
    expect(zoomLevel()).not.toHaveTextContent("1:1");
  },
  exerciseDoubleClickZoom = function exerciseDoubleClickZoom(): void {
    const image = fullImage();

    measureImageBox(image, {
      fitHeight: 350,
      fitWidth: 700,
      naturalHeight: 1000,
      naturalWidth: 2000,
    });
    measurePopoverWrap({ height: 600, width: 800 });

    // Click the centre of the fitted image. The first zoom is 1.25x fit, so
    // The image is 875px wide and its centre must sit at the plate centre.
    fireEvent.doubleClick(image, { clientX: 400, clientY: 300 });

    expect(image.style.width).toBe("875px");
    expect(image.style.transform).toMatch(
      /^translate\(-37\.5\d*px, 81\.25px\)$/,
    );
  },
  setupAlreadyFittedPlate =
    function setupAlreadyFittedPlate(): HTMLImageElement {
      const image = fullImage();

      measureImageBox(image, {
        fitHeight: 200,
        fitWidth: 400,
        naturalHeight: 200,
        naturalWidth: 400,
      });
      measurePopoverWrap({ height: 600, width: 800 });
      return image;
    },
  exerciseActualSizeRefusesWhenFitted =
    function exerciseActualSizeRefusesWhenFitted(
      image: LockedHTMLImageElement,
    ): void {
      const actualSize = screen.getByRole("button", { name: "1:1" });

      // Fit is already one image pixel per screen pixel, so the stop is inert:
      // It stays a choice (`aria-disabled`, not disabled) and says why.
      expect(actualSize).toHaveAttribute("aria-pressed", "false");
      expect(actualSize).toHaveAttribute("aria-disabled", "true");
      expect(actualSize).toHaveAttribute(
        "title",
        "The image already shows one image pixel per screen pixel",
      );

      fireEvent.click(actualSize);

      expect(image.style.width).toBe("");
    },
  exerciseZoomPastActualSize = function exerciseZoomPastActualSize(
    image: LockedHTMLImageElement,
  ): void {
    fireEvent.click(zoomButton("Zoom in"));

    expect(image.style.width).toBe("500px");
    expect(image.style.height).toBe("250px");
    expect(image.style.transform).toBe("translate(150px, 175px)");
    expect(zoomLevel()).toHaveTextContent("125%");
  },
  expectActualSizeStopAvailableAgain =
    function expectActualSizeStopAvailableAgain(): void {
      // Zoomed past the 1:1 fit, the stop has work again: it returns to actual
      // Size, and its title stops claiming the image already sits there.
      expect(screen.getByRole("button", { name: "1:1" })).not.toHaveAttribute(
        "aria-disabled",
      );
      expect(screen.getByRole("button", { name: "1:1" })).toHaveAttribute(
        "title",
        "Show the image at one image pixel per screen pixel",
      );

      fireEvent.click(screen.getByRole("button", { name: "1:1" }));
    },
  exerciseWheelZoom = function exerciseWheelZoom(): void {
    const image = fullImage();
    measureStandardPlate(image);

    // The Close hint must not promise a single Escape while zoomed.
    expectCloseShortcut("Esc");

    // A plain wheel over the plate zooms; no modifier is asked for.
    wheelZoom(image);

    expectImageZoom(image, "625px", "31%");
    expectCloseShortcut("Esc ×2");

    fireEvent.keyDown(testWindow, { key: "Escape" });

    expect(image.style.width).toBe("");
  },
  setupTallPlate = function setupTallPlate(): HTMLImageElement {
    const image = fullImage();

    measureImageBox(image, {
      fitHeight: 500,
      fitWidth: 1000,
      naturalHeight: 2500,
      naturalWidth: 5000,
    });
    measurePopoverWrap({ height: 600, width: 1000 });
    return image;
  },
  exerciseScrimUnwindsZoom = function exerciseScrimUnwindsZoom(
    onClose: () => void,
  ): void {
    const image = fullImage();
    measureStandardPlate(image);
    fireEvent.click(zoomButton("Zoom in"));

    expect(image.style.width).toBe("625px");

    // The first scrim click is the first Escape: it unwinds the zoom only.
    fireEvent.click(overlay());

    expect(onClose).not.toHaveBeenCalled();
    expect(image.style.width).toBe("");
  },
  imagePopoverZoomLadderSupport = {
    exerciseActualSizeRefusesWhenFitted,
    exerciseActualSizeStop,
    exerciseDoubleClickZoom,
    exerciseScrimUnwindsZoom,
    exerciseWheelZoom,
    exerciseZoomInAndFit,
    exerciseZoomPastActualSize,
    expectActualSizeStopAvailableAgain,
    expectActualSizeStopMarked,
    setupAlreadyFittedPlate,
    setupTallPlate,
  };

export default imagePopoverZoomLadderSupport;
