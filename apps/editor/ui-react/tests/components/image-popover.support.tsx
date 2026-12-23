import type { ComponentProps, JSX } from "react";
import { act, fireEvent } from "@testing-library/react";
import ImagePopover from "../../src/components/image-popover";
import domTypeGuards from "../../src/lib/dom-guards";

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
  },
  imagePopoverSupport = {
    BACK_1,
    BACK_THUMB_1,
    CACHED_IMAGE_WIDTH,
    FRONT_1,
    FRONT_2,
    FRONT_3,
    THUMB_1,
    THUMB_2,
    THUMB_3,
    box,
    finishDecode,
    fullImage,
    imageWrap,
    measureImageBox,
    measurePopoverWrap,
    measureStandardPlate,
    optionalFullImage,
    optionalThumbImage,
    overlay,
    popover,
    required,
    setupTest,
    thumbImage,
    zoomButton,
    zoomLevel,
  };

export default imagePopoverSupport;
