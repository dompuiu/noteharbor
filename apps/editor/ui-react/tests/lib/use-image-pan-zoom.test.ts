import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { PointerEvent as ReactPointerEvent } from "react";
import useImagePanZoom from "../../src/lib/use-image-pan-zoom";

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
  setupPanZoom = function setupPanZoom() {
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
    image.getBoundingClientRect = () =>
      plate(IMAGE_FIT_WIDTH, IMAGE_FIT_HEIGHT);
    wrapper.getBoundingClientRect = () => plate(WRAPPER_WIDTH, WRAPPER_HEIGHT);
    {
      const overlayReference = { current: overlay },
        rendered = renderHook(
          ({
            displayedSrc,
            fullLoaded,
            hasImage,
          }: {
            displayedSrc: string | undefined;
            fullLoaded: boolean;
            hasImage: boolean;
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
  ) {
    const { image, rerender, result, wrapper } = rendered;
    act(() => {
      result.current.imageRef.current = image;
      result.current.imageWrapRef.current = wrapper;
    });
    rerender({
      displayedSrc: "/front.jpg",
      fullLoaded: isFullLoaded,
      hasImage: true,
    });
  },
  pointerEvent = function pointerEvent(
    target: {
      hasPointerCapture: (pointerId: number) => boolean;
      releasePointerCapture: (pointerId: number) => void;
      setPointerCapture: (pointerId: number) => void;
    },
    overrides: Record<string, unknown> = {},
  ): ReactPointerEvent<HTMLImageElement> {
    return {
      clientX: 100,
      clientY: 100,
      currentTarget: target,
      pointerId: 1,
      preventDefault: vi.fn(),
      ...overrides,
    } as unknown as ReactPointerEvent<HTMLImageElement>;
  },
  pointerTarget = function pointerTarget() {
    return {
      hasPointerCapture: vi.fn(() => true),
      releasePointerCapture: vi.fn(),
      setPointerCapture: vi.fn(),
    };
  },
  translation = function translation(
    style: { transform?: string } | undefined,
  ) {
    const match = /translate\((?<x>-?\d+)px, (?<y>-?\d+)px\)/.exec(
      style?.transform ?? "",
    );

    return {
      x: Number(match?.[1] ?? Number.NaN),
      y: Number(match?.[2] ?? Number.NaN),
    };
  },
  setupZoomedPlate = function setupZoomedPlate() {
    const rendered = setupPanZoom(),
      { result } = rendered;

    act(() => result.current.measureImage());
    attachAndLoad(rendered);
    act(() => result.current.zoomTo(1));

    return rendered;
  },
  panBeforeZoom = function panBeforeZoom(
    rendered: ReturnType<typeof setupPanZoom>,
  ) {
    const { result } = rendered,
      beforeZoom = pointerTarget();

    act(() => result.current.onImagePointerDown(pointerEvent(beforeZoom)));

    expect(beforeZoom.setPointerCapture).not.toHaveBeenCalled();

    act(() => result.current.panStep("left"));
    act(() => result.current.zoomTo(1));
    {
      const beforePan = translation(result.current.imageStyle);
      act(() => result.current.panStep("left"));
      return {
        beforePan,
        initial: translation(result.current.imageStyle),
      };
    }
  },
  dragPlate = function dragPlate(
    rendered: ReturnType<typeof setupPanZoom>,
    initial: { x: number; y: number },
  ) {
    const { result } = rendered,
      target = pointerTarget();

    act(() => result.current.onImagePointerDown(pointerEvent(target)));

    expect(target.setPointerCapture).toHaveBeenCalledWith(1);
    expect(result.current.imageWrapClassName).toContain(
      "image-popover-image-wrap--dragging",
    );

    act(() => {
      const returnValue = result.current.onImagePointerMove(
        pointerEvent(target, { clientX: 60, clientY: 80 }),
      );
      return returnValue;
    });

    expect(translation(result.current.imageStyle)).toStrictEqual({
      x: initial.x - DRAG_OFFSET_X,
      y: initial.y - DRAG_OFFSET_Y,
    });

    return target;
  },
  ignoreOtherPointers = function ignoreOtherPointers(
    rendered: ReturnType<typeof setupPanZoom>,
    target: ReturnType<typeof pointerTarget>,
  ): void {
    const { result } = rendered;

    act(() => {
      const returnValue = result.current.onImagePointerMove(
        pointerEvent(target, { clientX: 0, clientY: 0, pointerId: 2 }),
      );
      return returnValue;
    });
    act(() =>
      result.current.onImagePointerUp(pointerEvent(target, { pointerId: 2 })),
    );
  },
  finishDrag = function finishDrag(
    rendered: ReturnType<typeof setupPanZoom>,
    target: ReturnType<typeof pointerTarget>,
    initial: { x: number; y: number },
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

    act(() => result.current.onImagePointerUp(pointerEvent(target)));

    expect(target.releasePointerCapture).toHaveBeenCalledWith(1);
    expect(result.current.imageWrapClassName).not.toContain(
      "image-popover-image-wrap--dragging",
    );
  },
  zoomWithImageState = function zoomWithImageState(
    rendered: ReturnType<typeof setupPanZoom>,
    properties: {
      displayedSrc: string;
      fullLoaded: boolean;
      hasImage: boolean;
    },
  ): void {
    rendered.rerender(properties);
    act(() => rendered.result.current.zoomTo(1));
  };

describe("useImagePanZoom", () => {
  test("zooms to a pannable plate and toggles back to fit", () => {
    expect.hasAssertions();

    const { result } = setupZoomedPlate();

    expect(result.current.zoomed).toBe(true);
    expect(result.current.pannable).toBe(true);
    expect(result.current.imageStyle?.width).toBe("2000px");

    act(() => result.current.toggleZoom({ clientX: 400, clientY: 300 }));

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

    act(() => rendered.result.current.zoomTo(1));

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
    act(() =>
      rendered.result.current.toggleZoom({ clientX: 100, clientY: 100 }),
    );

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
