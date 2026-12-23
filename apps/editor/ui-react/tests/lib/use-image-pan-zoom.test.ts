import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import useImagePanZoom from "../../src/lib/use-image-pan-zoom";

interface PanZoomStyle {
  readonly transform?: string;
  readonly width?: string | number;
}

interface PanZoomView {
  readonly imageRef: LockedReferenceObject<LockedHTMLImageElement | null>;
  readonly imageStyle: PanZoomStyle | undefined;
  readonly imageWrapClassName: string;
  readonly imageWrapRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly measureImage: () => void;
  readonly onImagePointerDown: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly onImagePointerMove: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly onImagePointerUp: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly panStep: (direction: "left" | "right" | "up" | "down") => void;
  readonly pannable: boolean;
  readonly toggleZoom: (event: {
    readonly clientX: number;
    readonly clientY: number;
  }) => void;
  readonly zoomTo: (nextScale: number) => void;
  readonly zoomed: boolean;
}

interface PointerTargetView {
  readonly hasPointerCapture: (pointerId: number) => boolean;
  readonly releasePointerCapture: (pointerId: number) => void;
  readonly setPointerCapture: (pointerId: number) => void;
}

interface SetupPanZoomResult {
  readonly image: LockedHTMLImageElement;
  readonly rerender: (properties?: {
    readonly displayedSrc: string | undefined;
    readonly fullLoaded: boolean;
    readonly hasImage: boolean;
  }) => void;
  readonly result: { readonly current: PanZoomView };
  readonly unmount: () => void;
  readonly wrapper: LockedHTMLDivElement;
}

const IMAGE_FIT_WIDTH = 500,
  IMAGE_FIT_HEIGHT = 250,
  WRAPPER_WIDTH = 800,
  WRAPPER_HEIGHT = 600,
  PAN_STEP_PX = 60,
  DRAG_OFFSET_X = 40,
  DRAG_OFFSET_Y = 20,
  plate = function plate(width: number, height: number): DOMRect {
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
  setupPanZoom = function setupPanZoom(): SetupPanZoomResult {
    const overlay = document.createElement("div"),
      wrapper = document.createElement("div"),
      image = document.createElement("img");
    Object.defineProperties(image, {
      naturalHeight: {
        configurable: true,
        value: 1000,
      },
      naturalWidth: {
        configurable: true,
        value: 2000,
      },
    });
    image.getBoundingClientRect = (): DOMRect =>
      plate(IMAGE_FIT_WIDTH, IMAGE_FIT_HEIGHT);
    wrapper.getBoundingClientRect = (): DOMRect =>
      plate(WRAPPER_WIDTH, WRAPPER_HEIGHT);
    {
      const overlayReference = { current: overlay },
        rendered = renderHook(
          ({
            displayedSrc,
            fullLoaded,
            hasImage,
          }: {
            readonly displayedSrc: string | undefined;
            readonly fullLoaded: boolean;
            readonly hasImage: boolean;
          }) => {
            const returnValue = useImagePanZoom({
              displayedSrc,
              fullLoaded,
              hasImage,
              noteKey: 1,
              overlayRef: overlayReference,
              src: displayedSrc,
              thumb: undefined,
            });
            return returnValue;
          },
          {
            initialProps: {
              displayedSrc: undefined as string | undefined,
              fullLoaded: true,
              hasImage: true,
            },
          },
        );

      return { ...rendered, image, wrapper };
    }
  },
  attachAndLoad = function attachAndLoad(
    rendered: ReturnType<typeof setupPanZoom>,
    isFullLoaded = true,
  ): void {
    const { image, rerender, result, wrapper } = rendered;
    act(() => {
      Reflect.set(result.current.imageRef, "current", image);
      Reflect.set(result.current.imageWrapRef, "current", wrapper);
    });
    rerender({
      displayedSrc: "/front.jpg",
      fullLoaded: isFullLoaded,
      hasImage: true,
    });
  },
  isLockedPointerEvent = function isLockedPointerEvent(
    value: unknown,
  ): value is LockedReactPointerEvent<LockedHTMLImageElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "clientX" in value &&
      "clientY" in value &&
      "currentTarget" in value &&
      "pointerId" in value &&
      "preventDefault" in value
    );
  },
  pointerEvent = function pointerEvent(
    target: PointerTargetView,
    overrides: Readonly<Record<string, unknown>> = {},
  ): LockedReactPointerEvent<LockedHTMLImageElement> {
    const event = {
      clientX: 100,
      clientY: 100,
      currentTarget: target,
      pointerId: 1,
      preventDefault: vi.fn(),
      ...overrides,
    };
    if (!isLockedPointerEvent(event)) {
      throw new TypeError("Expected a pointer event");
    }
    return event;
  },
  pointerTarget = function pointerTarget(): PointerTargetView {
    return {
      hasPointerCapture: vi.fn((): boolean => true),
      releasePointerCapture: vi.fn((): void => {}),
      setPointerCapture: vi.fn((): void => {}),
    };
  },
  translation = function translation(
    style: { readonly transform?: string } | undefined,
  ): { x: number; y: number } {
    const match = /translate\((?<x>-?\d+)px, (?<y>-?\d+)px\)/.exec(
      style?.transform ?? "",
    );

    return {
      x: Number(match?.[1] ?? Number.NaN),
      y: Number(match?.[2] ?? Number.NaN),
    };
  },
  setupZoomedPlate = function setupZoomedPlate(): SetupPanZoomResult {
    const rendered = setupPanZoom(),
      { result } = rendered;

    act(() => {
      result.current.measureImage();
    });
    attachAndLoad(rendered);
    act(() => {
      result.current.zoomTo(1);
    });

    return rendered;
  },
  panBeforeZoom = function panBeforeZoom(
    rendered: ReturnType<typeof setupPanZoom>,
  ): {
    beforePan: { x: number; y: number };
    initial: { x: number; y: number };
  } {
    const { result } = rendered,
      beforeZoom = pointerTarget();

    act(() => {
      result.current.onImagePointerDown(pointerEvent(beforeZoom));
    });

    expect(beforeZoom.setPointerCapture).not.toHaveBeenCalled();

    act(() => {
      result.current.panStep("left");
    });
    act(() => {
      result.current.zoomTo(1);
    });
    {
      const beforePan = translation(result.current.imageStyle);
      act(() => {
        result.current.panStep("left");
      });
      return {
        beforePan,
        initial: translation(result.current.imageStyle),
      };
    }
  },
  dragPlate = function dragPlate(
    rendered: ReturnType<typeof setupPanZoom>,
    initial: { readonly x: number; readonly y: number },
  ): PointerTargetView {
    const { result } = rendered,
      target = pointerTarget();

    act(() => {
      result.current.onImagePointerDown(pointerEvent(target));
    });

    expect(target.setPointerCapture).toHaveBeenCalledWith(1);
    expect(result.current.imageWrapClassName).toContain(
      "image-popover-image-wrap--dragging",
    );

    act(() => {
      result.current.onImagePointerMove(
        pointerEvent(target, { clientX: 60, clientY: 80 }),
      );
    });

    expect(translation(result.current.imageStyle)).toStrictEqual({
      x: initial.x - DRAG_OFFSET_X,
      y: initial.y - DRAG_OFFSET_Y,
    });

    return target;
  },
  ignoreOtherPointers = function ignoreOtherPointers(
    rendered: ReturnType<typeof setupPanZoom>,
    target: PointerTargetView,
  ): void {
    const { result } = rendered;

    act(() => {
      result.current.onImagePointerMove(
        pointerEvent(target, { clientX: 0, clientY: 0, pointerId: 2 }),
      );
    });
    act(() => {
      result.current.onImagePointerUp(pointerEvent(target, { pointerId: 2 }));
    });
  },
  finishDrag = function finishDrag(
    rendered: ReturnType<typeof setupPanZoom>,
    target: PointerTargetView,
    initial: { readonly x: number; readonly y: number },
  ): void {
    const { result } = rendered;

    ignoreOtherPointers(rendered, target);

    expect(translation(result.current.imageStyle)).toStrictEqual({
      x: initial.x - DRAG_OFFSET_X,
      y: initial.y - DRAG_OFFSET_Y,
    });
    expect(result.current.imageWrapClassName).toContain(
      "image-popover-image-wrap--dragging",
    );

    act(() => {
      result.current.onImagePointerUp(pointerEvent(target));
    });

    expect(target.releasePointerCapture).toHaveBeenCalledWith(1);
    expect(result.current.imageWrapClassName).not.toContain(
      "image-popover-image-wrap--dragging",
    );
  },
  zoomWithImageState = function zoomWithImageState(
    rendered: ReturnType<typeof setupPanZoom>,
    properties: {
      readonly displayedSrc: string;
      readonly fullLoaded: boolean;
      readonly hasImage: boolean;
    },
  ): void {
    rendered.rerender(properties);
    act(() => {
      rendered.result.current.zoomTo(1);
    });
  };

describe("useImagePanZoom", () => {
  test("zooms to a pannable plate and toggles back to fit", () => {
    expect.hasAssertions();

    const { result } = setupZoomedPlate();

    expect(result.current.zoomed).toBe(true);
    expect(result.current.pannable).toBe(true);
    expect(result.current.imageStyle?.width).toBe("2000px");

    act(() => {
      result.current.toggleZoom({ clientX: 400, clientY: 300 });
    });

    expect(result.current.zoomed).toBe(false);
    expect(result.current.imageStyle).toBeUndefined();
  });

  test("drags a pannable image and ignores other pointers", () => {
    expect.hasAssertions();

    const rendered = setupPanZoom();

    attachAndLoad(rendered);

    {
      const { beforePan, initial } = panBeforeZoom(rendered);

      expect(initial).toStrictEqual({
        x: beforePan.x + PAN_STEP_PX,
        y: beforePan.y,
      });

      {
        const target = dragPlate(rendered, initial);

        finishDrag(rendered, target, initial);
      }
    }
  });

  test("ignores zoom without an image or a measured, loaded fit", () => {
    expect.hasAssertions();

    const rendered = setupPanZoom();

    act(() => {
      rendered.result.current.zoomTo(1);
    });

    expect(rendered.result.current.zoomed).toBe(false);

    zoomWithImageState(rendered, {
      displayedSrc: "/front.jpg",
      fullLoaded: false,
      hasImage: true,
    });

    expect(rendered.result.current.zoomed).toBe(false);

    zoomWithImageState(rendered, {
      displayedSrc: "/front.jpg",
      fullLoaded: true,
      hasImage: true,
    });
    act(() => {
      rendered.result.current.toggleZoom({ clientX: 100, clientY: 100 });
    });

    expect(rendered.result.current.zoomed).toBe(false);
  });

  test("ignores a wheel before the full image loads", () => {
    expect.hasAssertions();

    const rendered = setupPanZoom(),
      { result, image } = rendered;
    attachAndLoad(rendered, false);

    {
      const wheel = new WheelEvent("wheel", {
        cancelable: true,
        deltaY: -100,
      });
      act(() => {
        image.dispatchEvent(wheel);
      });

      expect(wheel.defaultPrevented).toBe(true);
    }

    expect(result.current.zoomed).toBe(false);
  });
});
