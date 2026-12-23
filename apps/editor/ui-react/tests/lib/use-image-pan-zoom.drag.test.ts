import { describe, expect, test } from "vitest";
import { act } from "@testing-library/react";
import useImagePanZoomSupport from "./use-image-pan-zoom.support";

const {
    DRAG_OFFSET_X,
    DRAG_OFFSET_Y,
    PAN_STEP_PX,
    attachAndLoad,
    pointerEvent,
    pointerTarget,
    setupPanZoom,
    translation,
  } = useImagePanZoomSupport,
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
  ): ReturnType<typeof pointerTarget> {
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
    target: ReturnType<typeof pointerTarget>,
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
    target: ReturnType<typeof pointerTarget>,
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
  };

describe("useImagePanZoom dragging", () => {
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
});
