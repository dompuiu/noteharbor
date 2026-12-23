import type { ComponentProps, JSX } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import ImagePopover from "../../src/components/image-popover";
import domTypeGuards from "../../src/lib/dom-guards";
import imagePreloadModule from "../../src/lib/image-preload";
import runWithSetupModule from "../support/run-with-setup";
import testWindow from "../support/window";

var { preloadImage } = imagePreloadModule;

const FRONT_1 = "/api/images/notes/1/front-full.jpg?v=1",
  THUMB_1 = "/api/images/notes/1/front-thumbnail.jpg?v=1",
  BACK_1 = "/api/images/notes/1/back-full.jpg?v=1",
  BACK_THUMB_1 = "/api/images/notes/1/back-thumbnail.jpg?v=1",
  THUMB_2 = "/api/images/notes/2/front-thumbnail.jpg?v=1",
  FRONT_2 = "/api/images/notes/2/front-full.jpg?v=1",
  FRONT_3 = "/api/images/notes/3/front-full.jpg?v=1",
  THUMB_3 = "/api/images/notes/3/front-thumbnail.jpg?v=1",
  CACHED_IMAGE_WIDTH = 800,
  pendingDecodeState = { bySource: new Map<string | null, () => void>() },
  popover = function popover(
    overrides: Readonly<Partial<ComponentProps<typeof ImagePopover>>> = {},
  ): JSX.Element {
    return (
      <ImagePopover
        alt="1 leu - 100, Front"
        availableSides={["front", "back"]}
        canGoNext
        canGoPrevious
        counterPosition={1}
        counterTotal={3}
        noteKey={1}
        noteLabel="1 leu - 100"
        onClose={() => {}}
        onJump={() => {}}
        onNext={() => {}}
        onPrevious={() => {}}
        onSelectSide={() => {}}
        placeholderText="No image yet."
        side="front"
        src={FRONT_1}
        thumb={THUMB_1}
        {...overrides}
      />
    );
  },
  finishDecode = async function finishDecode(source: string): Promise<void> {
    await act(async () => {
      pendingDecodeState.bySource.get(source)?.();
      await Promise.resolve();
    });
  },
  required = function required<T>(value: T | null | undefined): T {
    if (value === null || value === undefined) {
      throw new Error("Expected element to be present");
    }
    return value;
  },
  fullImage = function fullImage(): HTMLImageElement {
    return required(
      document.querySelector<HTMLImageElement>(".image-popover-full"),
    );
  },
  optionalFullImage = function optionalFullImage(): HTMLImageElement | null {
    return document.querySelector<HTMLImageElement>(".image-popover-full");
  },
  thumbImage = function thumbImage(): HTMLElement {
    return required(
      document.querySelector<HTMLElement>(".image-popover-thumb"),
    );
  },
  optionalThumbImage = function optionalThumbImage(): HTMLElement | null {
    return document.querySelector<HTMLElement>(".image-popover-thumb");
  },
  imageWrap = function imageWrap(): HTMLElement {
    return required(
      document.querySelector<HTMLElement>(".image-popover-image-wrap"),
    );
  },
  zoomLevel = function zoomLevel(): HTMLElement {
    return required(
      document.querySelector<HTMLElement>(".image-popover-zoom-level"),
    );
  },
  zoomButton = function zoomButton(label: string): HTMLElement {
    return required(
      document.querySelector<HTMLElement>(
        `[aria-label="${CSS.escape(label)}"]`,
      ),
    );
  },
  overlay = function overlay(): HTMLElement {
    return required(
      document.querySelector<HTMLElement>(".image-popover-overlay"),
    );
  },
  box = function box({
    width,
    height,
  }: {
    readonly width: number;
    readonly height: number;
  }): DOMRect {
    return {
      bottom: height,
      height,
      left: 0,
      right: width,
      toJSON: () => ({}),
      top: 0,
      width,
      x: 0,
      y: 0,
    };
  },
  measureImageBox = function measureImageBox(
    image: LockedHTMLImageElement,
    {
      naturalWidth,
      naturalHeight,
      fitWidth,
      fitHeight,
    }: {
      readonly naturalWidth: number;
      readonly naturalHeight: number;
      readonly fitWidth: number;
      readonly fitHeight: number;
    },
  ): void {
    Object.defineProperties(image, {
      naturalHeight: {
        configurable: true,
        value: naturalHeight,
      },
      naturalWidth: {
        configurable: true,
        value: naturalWidth,
      },
    });
    Reflect.set(image, "getBoundingClientRect", () =>
      box({ height: fitHeight, width: fitWidth }),
    );
    fireEvent.load(domTypeGuards.requireElement(image));
  },
  measurePopoverWrap = function measurePopoverWrap({
    width,
    height,
  }: {
    readonly width: number;
    readonly height: number;
  }): void {
    imageWrap().getBoundingClientRect = (): DOMRect => box({ height, width });
  },
  measureStandardPlate = function measureStandardPlate(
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
  expectWarmingThumbOnly = function expectWarmingThumbOnly(): void {
    expect(thumbImage()).toHaveAttribute("src", THUMB_1);
    expect(imageWrap()).toHaveClass("image-popover-image-wrap--warming");
    expect(optionalFullImage()).toBeNull();
    expect(document.querySelector(".image-loading-spinner")).not.toBeNull();
  },
  exerciseHeldFullPlate = function exerciseHeldFullPlate(
    rerender: ReturnType<typeof render>["rerender"],
    element: LockedHTMLImageElement,
  ): void {
    rerender(popover({ alt: "5 lei front", src: FRONT_2, thumb: THUMB_2 }));

    expect(fullImage()).toBe(element);
    expect(element).toHaveAttribute("src", FRONT_1);
    expect(thumbImage()).toHaveAttribute("src", THUMB_2);
    expect(imageWrap()).toHaveClass("image-popover-image-wrap--warming");
  },
  finishHeldFullPlate = async function finishHeldFullPlate(
    element: LockedHTMLImageElement,
  ): Promise<void> {
    await finishDecode(FRONT_2);

    expect(fullImage()).toBe(element);
    expect(element).toHaveAttribute("src", FRONT_2);
  },
  exerciseArrowRelease = async function exerciseArrowRelease(
    rerender: ReturnType<typeof render>["rerender"],
  ): Promise<void> {
    fireEvent.keyDown(testWindow, { key: "ArrowRight" });
    rerender(popover({ src: FRONT_2 }));
    rerender(popover({ src: FRONT_3 }));
    fireEvent.keyUp(testWindow, { key: "ArrowRight" });
    await finishDecode(FRONT_2);

    expect(fullImage()).toHaveAttribute("src", FRONT_1);

    await finishDecode(FRONT_3);

    expect(fullImage()).toHaveAttribute("src", FRONT_3);
  },
  exerciseHeldKeyRepeat = async function exerciseHeldKeyRepeat(
    rerender: ReturnType<typeof render>["rerender"],
    onNext: () => void,
  ): Promise<void> {
    fireEvent.keyDown(testWindow, { key: "ArrowRight" });

    expect(onNext).toHaveBeenCalledTimes(1);

    rerender(popover({ onNext, src: FRONT_2 }));
    fireEvent.keyDown(testWindow, { key: "ArrowRight", repeat: true });

    expect(onNext).toHaveBeenCalledTimes(1);

    await finishDecode(FRONT_2);
    fireEvent.keyDown(testWindow, { key: "ArrowRight", repeat: true });

    expect(onNext).toHaveBeenCalledTimes(2);
  },
  exerciseLateImageError = function exerciseLateImageError(
    rerender: ReturnType<typeof render>["rerender"],
  ): void {
    const element = fullImage();

    expect(element).toHaveAttribute("src", FRONT_1);

    rerender(popover({ src: BACK_1, thumb: BACK_THUMB_1 }));
    fireEvent.error(element);
  },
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
    expect(
      screen.getByRole("button", { name: "Close preview" }),
    ).toHaveAttribute("data-shortcut", "Esc");

    // A plain wheel over the plate zooms; no modifier is asked for.
    fireEvent.wheel(image, {
      clientX: 400,
      clientY: 300,
      deltaY: -100,
    });

    expect(image.style.width).toBe("625px");
    expect(zoomLevel()).toHaveTextContent("31%");
    expect(
      screen.getByRole("button", { name: "Close preview" }),
    ).toHaveAttribute("data-shortcut", "Esc ×2");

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
  expectDialogIdentity = function expectDialogIdentity(): Element | null {
    const dialog = screen.getByRole("dialog", { name: "1 leu - 100" }),
      announcer = dialog.querySelector(
        '.image-popover-announcer[role="status"]',
      );

    expect(
      within(dialog).getByRole("heading", {
        level: 2,
        name: "1 leu - 100",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "1 leu - 100, Front" }),
    ).toBeInTheDocument();
    // The note label is the topbar's first line, with no eyebrow above it.
    expect(
      dialog.querySelector(":scope .image-popover-topbar .eyebrow"),
    ).toBeNull();

    expect(announcer).toHaveAttribute("role", "status");
    expect(announcer).toHaveTextContent("1 leu - 100, Front, image 1 of 3");

    return announcer;
  },
  exerciseDialogAnnouncements = async function exerciseDialogAnnouncements(
    rerender: ReturnType<typeof render>["rerender"],
  ): Promise<void> {
    const announcer = expectDialogIdentity();

    rerender(popover({ side: "back", src: BACK_1, thumb: BACK_THUMB_1 }));
    await finishDecode(BACK_1);

    expect(announcer).toHaveTextContent("1 leu - 100, Back, image 1 of 3");
  },
  exerciseSideToggle = function exerciseSideToggle(
    onSelectSide: () => void,
  ): void {
    const front = screen.getByRole("button", { name: "Front" }),
      back = screen.getByRole("button", { name: "Back" });

    expect(front).toHaveAttribute("aria-pressed", "true");
    expect(back).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(back);

    expect(onSelectSide).toHaveBeenCalledWith("back");

    // The open side is not a switch away from itself.
    fireEvent.click(front);
  },
  exerciseMissingSideState = function exerciseMissingSideState(): void {
    const back = screen.getByRole("button", { name: "Back" });

    // `aria-disabled`, not disabled: the pressed state stays readable.
    expect(back).toHaveAttribute("aria-pressed", "true");
    expect(back).toHaveAttribute("aria-disabled", "true");
    expect(document.querySelector(".image-popover-empty-state")).not.toBeNull();
    expect(screen.queryByRole("group", { name: "Image zoom" })).toBeNull();

    fireEvent.click(back);
  },
  expectMissingPlateControls = function expectMissingPlateControls(): void {
    expect(document.querySelector(".image-popover-empty-state")).not.toBeNull();
    expect(screen.getByText("front-full.jpg")).toBeInTheDocument();
    // The note still claims the scan, so the zoom instrument stays on screen,
    // But there are no pixels to step through: the segments stay choices, the
    // 1:1 stop names the missing file, and the readout shows no scale.
    expect(
      screen.getByRole("group", { name: "Image zoom" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zoom in" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "1:1" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  },
  expectMissingPlateStatus = function expectMissingPlateStatus(): void {
    expect(screen.getByRole("button", { name: "1:1" })).toHaveAttribute(
      "title",
      "Image unavailable",
    );
    expect(zoomLevel()).toHaveTextContent("—");
    expect(screen.getByRole("button", { name: "Front" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("button", { name: "Edit note" }),
    ).toBeInTheDocument();
    expect(
      document.querySelector('.image-popover-announcer[role="status"]'),
    ).toHaveTextContent("image unavailable");
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    });
    pendingDecodeState.bySource.clear();
    HTMLImageElement.prototype.decode = async function decode(
      this: LockedHTMLImageElement,
    ): Promise<void> {
      const source = this.getAttribute("src");
      return new Promise<void>((resolve) => {
        pendingDecodeState.bySource.set(source, resolve);
      });
    };
  };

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

{
  const registerZoomGroupA = function registerZoomGroupA(): void {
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

          expect(imageWrap()).not.toHaveClass(
            "image-popover-image-wrap--zoomed",
          );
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
    },
    registerZoomGroupB = function registerZoomGroupB(): void {
      test("does not shrink a scan that already fits the plate", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          render(popover());
          await finishDecode(FRONT_1);
          const image = setupAlreadyFittedPlate();

          exerciseActualSizeRefusesWhenFitted(image);
          exerciseZoomPastActualSize(image);
          expectActualSizeStopAvailableAgain();

          expect(image.style.width).toBe("");
          expect(zoomLevel()).toHaveTextContent("100%");
        });
      });

      test("wheel zooms in, and Escape unwinds the zoom before closing", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const onClose = vi.fn<() => void>();

          render(popover({ onClose }));
          await finishDecode(FRONT_1);
          exerciseWheelZoom();

          expect(zoomLevel()).toHaveTextContent("25%");
          expect(onClose).not.toHaveBeenCalled();

          fireEvent.keyDown(testWindow, { key: "Escape" });

          expect(onClose).toHaveBeenCalledTimes(1);
        });
      });

      test("a wheel zoom cancels the wheel event so the overlay stays put", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          render(popover());
          await finishDecode(FRONT_1);

          const image = fullImage();

          measureImageBox(image, {
            fitHeight: 250,
            fitWidth: 500,
            naturalHeight: 1000,
            naturalWidth: 2000,
          });
          measurePopoverWrap({ height: 600, width: 800 });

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
        });
      });

      test("keeps 1:1 as the top stop when the ladder ends below it", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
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
        });
      });

      test("the scrim steps back to Fit before it closes", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const onClose = vi.fn<() => void>();

          render(popover({ onClose }));
          await finishDecode(FRONT_1);
          exerciseScrimUnwindsZoom(onClose);

          fireEvent.click(overlay());

          expect(onClose).toHaveBeenCalledTimes(1);
        });
      });
    };

  describe("image popover zoom", () => {
    registerZoomGroupA();
    registerZoomGroupB();
  });
}

{
  const registerSideGroupA = function registerSideGroupA(): void {
      test("names the dialog with the note and announces side and position", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          const { rerender } = render(popover());
          await finishDecode(FRONT_1);
          await exerciseDialogAnnouncements(rerender);
        });
      });

      test("the collection sits beneath the title and joins the announcement", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          render(popover({ collectionName: "Vault" }));

          const dialog = screen.getByRole("dialog", { name: "1 leu - 100" }),
            collection = dialog.querySelector(".image-popover-collection-name");

          expect(collection).toHaveTextContent("Vault");
          expect(
            dialog.querySelector('.image-popover-announcer[role="status"]'),
          ).toHaveTextContent("1 leu - 100, Vault, Front, image 1 of 3");
        });
      });

      test("no collection line is painted when the source has none", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          render(popover({ collectionName: "  " }));

          expect(
            document.querySelector(".image-popover-collection-name"),
          ).toBeNull();
          expect(
            document.querySelector('.image-popover-announcer[role="status"]'),
          ).toHaveTextContent("1 leu - 100, Front, image 1 of 3");
        });
      });

      test("describes the dialog with the two-stage Escape rule", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          render(popover());
          await finishDecode(FRONT_1);

          const dialog = screen.getByRole("dialog", { name: "1 leu - 100" });

          // The rule is read once, on open, before the live status is touched.
          expect(dialog).toHaveAccessibleDescription(
            "Escape returns a zoomed image to Fit, then closes the preview. " +
              "1 leu - 100, Front, image 1 of 3",
          );
        });
      });

      test("the Front | Back toggle marks the open side and asks for the other", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          const onSelectSide = vi.fn<() => void>();

          render(popover({ onSelectSide }));
          exerciseSideToggle(onSelectSide);

          expect(onSelectSide).toHaveBeenCalledTimes(1);
        });
      });

      test("a missing side shows the empty state without a zoom cluster", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          const onEdit = vi.fn<() => void>(),
            onSelectSide = vi.fn<() => void>();

          render(
            popover({
              availableSides: ["front"],
              onEdit,
              onSelectSide,
              side: "back",
              src: undefined,
              thumb: undefined,
            }),
          );

          exerciseMissingSideState();

          expect(onSelectSide).not.toHaveBeenCalled();

          fireEvent.click(screen.getByRole("button", { name: "Edit note" }));

          expect(onEdit).toHaveBeenCalledTimes(1);
        });
      });

      test("a present side stays reachable from a missing one", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          const onSelectSide = vi.fn<() => void>();

          render(
            popover({
              availableSides: ["front"],
              onSelectSide,
              side: "back",
              src: undefined,
              thumb: undefined,
            }),
          );

          fireEvent.click(screen.getByRole("button", { name: "Front" }));

          expect(onSelectSide).toHaveBeenCalledWith("front");
          // Without an editor callback (the Showcase) there is nothing to offer.
          expect(
            screen.queryByRole("button", { name: "Edit note" }),
          ).toBeNull();
        });
      });

      test("the announcement says when a page has no image", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          render(
            popover({
              availableSides: ["front"],
              side: "back",
              src: undefined,
              thumb: undefined,
            }),
          );

          expect(
            document.querySelector('.image-popover-announcer[role="status"]'),
          ).toHaveTextContent("1 leu - 100, Back, image 1 of 3, no image");
        });
      });

      test("a scan whose file is gone shows the missing state with its file name", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, async () => {
          render(popover({ onEdit: () => {} }));
          await finishDecode(FRONT_1);

          fireEvent.error(fullImage());

          expectMissingPlateControls();
          expectMissingPlateStatus();
        });
      });

      test("a broken warming thumbnail also shows the missing state", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          render(popover());

          fireEvent.error(thumbImage());

          expect(optionalFullImage()).toBeNull();
          // The quiet line names the file that failed, not the full scan behind it.
          expect(screen.getByText("front-thumbnail.jpg")).toBeInTheDocument();
        });
      });
    },
    registerSideGroupB = function registerSideGroupB(): void {
      test("the image counter is a spinbutton so the position reads as one", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          render(popover());

          const counter = screen.getByRole("spinbutton", {
            name: "Image position",
          });

          expect(counter).toHaveAttribute("aria-valuenow", "1");
          expect(counter).toHaveAttribute("aria-valuemin", "1");
          expect(counter).toHaveAttribute("aria-valuemax", "3");
          expect(counter).toHaveAttribute("aria-valuetext", "1 of 3");
        });
      });

      test("the image counter names the image domain in the pill", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          render(popover());

          const counter = required(
            screen
              .getByRole("spinbutton", { name: "Image position" })
              .closest<HTMLElement>(".note-counter-value"),
          );

          // The gap after the noun is CSS margin, so the label and the numbers are
          // Separate text runs.
          expect(
            counter.querySelector(".note-counter-label"),
          ).toHaveTextContent("Image");
          expect(counter).toHaveTextContent("1 / 3");
        });
      });
    };

  describe("image popover side and naming", () => {
    registerSideGroupA();
    registerSideGroupB();
  });
}
