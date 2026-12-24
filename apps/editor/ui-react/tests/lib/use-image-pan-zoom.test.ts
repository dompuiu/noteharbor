import { describe, expect, test } from "vitest";
import { act } from "@testing-library/react";
import useImagePanZoomSupport from "./use-image-pan-zoom.support";

const { attachAndLoad, setupPanZoom, setupZoomedPlate, zoomWithImageState } =
    useImagePanZoomSupport,
  expectIgnoredBeforeMeasuredLoad = function expectIgnoredBeforeMeasuredLoad(
    rendered: ReturnType<typeof setupPanZoom>,
  ): void {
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
  },
  expectIgnoredAfterUnmeasuredLoad = function expectIgnoredAfterUnmeasuredLoad(
    rendered: ReturnType<typeof setupPanZoom>,
  ): void {
    zoomWithImageState(rendered, {
      displayedSrc: "/front.jpg",
      fullLoaded: true,
      hasImage: true,
    });
    act(() => {
      rendered.result.current.toggleZoom({ clientX: 100, clientY: 100 });
    });

    expect(rendered.result.current.zoomed).toBe(false);
  },
  exercisePreLoadWheel = function exercisePreLoadWheel(): void {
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
  },
  registerZoomToggleTest = function registerZoomToggleTest(): void {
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
  },
  registerIgnoredZoomTest = function registerIgnoredZoomTest(): void {
    test("ignores zoom without an image or a measured, loaded fit", () => {
      expect.hasAssertions();

      const rendered = setupPanZoom();
      expectIgnoredBeforeMeasuredLoad(rendered);
      expectIgnoredAfterUnmeasuredLoad(rendered);
    });
  },
  registerPreLoadWheelTest = function registerPreLoadWheelTest(): void {
    test("ignores a wheel before the full image loads", () => {
      expect.hasAssertions();

      exercisePreLoadWheel();
    });
  };

describe("useImagePanZoom", () => {
  registerZoomToggleTest();
  registerIgnoredZoomTest();
  registerPreLoadWheelTest();
});
