/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/prefer-const, eslint/sort-imports, eslint/sort-keys, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-boolean-name, unicorn-js/name-replacements, unicorn-js/no-unnecessary-global-this, unicorn-js/no-unnecessary-parameters, unicorn-js/prefer-object-define-properties, unicorn/no-null, unicorn/no-useless-undefined, vitest/max-expects, vitest/no-conditional-in-test -- Pan/zoom hook tests exercise measurement, zoom ladder, gestures, panning, wheels, and resets. */
import { describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import useImagePanZoom, {
  type ImagePanZoom,
} from "../src/lib/use-image-pan-zoom";
import fakeResizeObserver from "./support/fake-resize-observer";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  makeRect = function makeRect(
    top: number,
    width: number,
    height: number,
  ): DOMRect {
    return {
      bottom: top + height,
      height,
      left: 0,
      right: 0 + width,
      toJSON: () => ({}),
      top,
      width,
      x: 0,
      y: top,
    };
  },
  flush = function flush(): void {
    flushStagedWrites();
  };

interface ZoomHarness {
  model?: ImagePanZoom;
  readonly setDisplayedSrc: (value: string | undefined) => void;
  readonly setFullLoaded: (value: boolean) => void;
  readonly setHasImage: (value: boolean) => void;
  readonly setNoteKey: (value: number) => void;
  readonly setSrc: (value: string | undefined) => void;
  readonly setThumb: (value: string | undefined) => void;
  image?: LockedHTMLImageElement;
  wrap?: LockedHTMLDivElement;
  readonly overlay: HTMLDivElement;
}

const createHarness = function createHarness(): {
  readonly state: ZoomHarness;
  readonly unmount: () => void;
} {
  const [displayedSource, setDisplayedSrc] = createSignal<string | undefined>(
      undefined,
    ),
    [fullLoaded, setFullLoaded] = createSignal(false),
    [hasImage, setHasImage] = createSignal(false),
    [noteKey, setNoteKey] = createSignal(1),
    [src, setSrc] = createSignal<string | undefined>(undefined),
    [thumb, setThumb] = createSignal<string | undefined>(undefined),
    overlay = document.createElement("div"),
    overlayRef: LockedReferenceObject<LockedHTMLElement | null> = {
      current: overlay,
    },
    state: ZoomHarness = {
      overlay,
      setDisplayedSrc,
      setFullLoaded,
      setHasImage,
      setNoteKey,
      setSrc,
      setThumb,
    },
    Harness = function Harness(): JSX.Element {
      const model = useImagePanZoom({
        get displayedSrc(): string | undefined {
          return displayedSource();
        },
        get fullLoaded(): boolean {
          return fullLoaded();
        },
        get hasImage(): boolean {
          return hasImage();
        },
        get noteKey(): number {
          return noteKey();
        },
        overlayRef,
        get src(): string | undefined {
          return src();
        },
        get thumb(): string | undefined {
          return thumb();
        },
      });
      state.model = model;
      return (
        <div
          ref={(element: LockedHTMLDivElement | null): void => {
            model.imageWrapRef.current = element;
            state.wrap = element ?? undefined;
          }}
        >
          <img
            alt=""
            ref={(element: LockedHTMLImageElement | null): void => {
              model.imageRef.current = element;
              state.image = element ?? undefined;
            }}
          />
        </div>
      );
    },
    { unmount } = render(() => <Harness />);
  flush();
  return { state, unmount };
};

describe("image pan zoom", () => {
  test("measures images, handles loading states, zoom ladder, styles, and pannable state", () => {
    expect.hasAssertions();

    const originalResizeObserver = globalThis.ResizeObserver;
    vi.stubGlobal("ResizeObserver", fakeResizeObserver);
    fakeResizeObserver.instances.length = 0;
    const { state, unmount } = createHarness(),
      { model } = state;
    if (!model || !state.image || !state.wrap) {
      throw new Error("pan zoom harness did not mount");
    }
    state.overlay.tabIndex = -1;
    const { image } = state,
      { wrap } = state;
    Object.defineProperties(image, {
      naturalWidth: {
        configurable: true,
        value: 1000,
        writable: true,
      },
      naturalHeight: {
        configurable: true,
        value: 500,
        writable: true,
      },
    });
    let imageRect = makeRect(0, 0, 0),
      wrapRect = makeRect(0, 300, 200);
    Reflect.set(image, "getBoundingClientRect", () => imageRect);
    Reflect.set(wrap, "getBoundingClientRect", () => wrapRect);

    expect(model.actualSize).toStrictEqual({
      inert: true,
      pressed: false,
      title: "Image unavailable",
    });
    expect(model.canZoomIn).toBe(false);
    expect(model.canZoomOut).toBe(false);
    expect(model.getImageStyle()).toBeUndefined();
    expect(model.getImageWrapStyle()).toBeUndefined();
    expect(model.imageWrapClassName).toBe("image-popover-image-wrap");
    expect(model.pannable).toBe(false);
    expect(model.showThumb).toBe(false);
    expect(model.zoomed).toBe(false);
    expect(model.zoomPercent).toBe(0);

    state.setDisplayedSrc("/img.jpg");
    state.setSrc("/img.jpg");
    state.setFullLoaded(true);
    state.setHasImage(true);
    flush();

    expect(fakeResizeObserver.instances).toHaveLength(1);
    expect(fakeResizeObserver.instances[0]?.observed).toStrictEqual([
      wrap,
      state.overlay,
    ]);
    expect(model.actualSize).toStrictEqual({
      inert: true,
      pressed: false,
      title: "The image's size is not known yet",
    });
    expect(model.canZoomIn).toBe(false);
    expect(model.getImageWrapStyle()).toBeUndefined();

    imageRect = makeRect(0, 100, 50);
    model.measureImage();
    flush();

    expect(model.actualSize).toStrictEqual({
      inert: false,
      pressed: false,
      title: "Show the image at one image pixel per screen pixel",
    });
    expect(model.canZoomIn).toBe(true);
    expect(model.canZoomOut).toBe(false);
    expect(model.zoomPercent).toBe(10);
    expect(model.getImageStyle()).toBeUndefined();
    expect(model.getImageWrapStyle()).toStrictEqual({
      "--image-popover-fit-height": "50px",
      "--image-popover-fit-width": "100px",
    });
    expect(model.showThumb).toBe(false);
    expect(model.pannable).toBe(false);

    fakeResizeObserver.instances[0]?.notify();
    imageRect = makeRect(0, 200, 100);
    fakeResizeObserver.instances[0]?.notify();
    flush();

    expect(model.zoomPercent).toBe(20);

    // Loading thumbnail and full-loaded state.
    state.setFullLoaded(false);
    flush();

    expect(model.showThumb).toBe(false);
    expect(model.zoomPercent).toBe(0);
    expect(model.actualSize.title).toBe("The image is still loading");
    expect(model.canZoomIn).toBe(false);

    state.setThumb("/thumb.jpg");
    flush();

    expect(model.showThumb).toBe(true);
    expect(model.imageWrapClassName).toContain(
      "image-popover-image-wrap--warming",
    );

    state.setThumb("/img.jpg");
    flush();

    expect(model.showThumb).toBe(false);

    state.setFullLoaded(true);
    state.setThumb("/thumb.jpg");
    flush();

    // Zoom ladder, actual size, and panning.
    model.zoomIn();
    flush();

    expect(model.zoomed).toBe(true);
    expect(model.zoomPercent).toBe(25);
    expect(model.canZoomIn).toBe(true);
    expect(model.canZoomOut).toBe(true);
    expect(model.getImageStyle()).toStrictEqual({
      height: "125px",
      left: "0",
      maxHeight: "none",
      maxWidth: "none",
      position: "absolute",
      top: "0",
      transform: "translate(25px, 37.5px)",
      width: "250px",
    });
    expect(model.getImageWrapStyle()).toStrictEqual({
      "--image-popover-fit-height": "100px",
      "--image-popover-fit-width": "200px",
      height: "100px",
    });
    expect(model.imageWrapClassName).toContain(
      "image-popover-image-wrap--zoomed",
    );
    expect(model.imageWrapClassName).not.toContain(
      "image-popover-image-wrap--pannable",
    );
    expect(image.getAttribute("style")).toContain("width: 250px");
    expect(image.getAttribute("style")).toContain("height: 125px");

    imageRect = makeRect(0, 300, 150);
    model.measureImage();
    flush();

    expect(model.zoomPercent).toBe(30);

    imageRect = makeRect(0, 100, 50);

    model.zoomTo(1);
    flush();

    expect(model.actualSize.pressed).toBe(true);
    expect(model.pannable).toBe(true);
    expect(model.imageWrapClassName).toContain(
      "image-popover-image-wrap--pannable",
    );
    expect(model.getImageStyle()?.width).toBe("1000px");
    expect(model.showThumb).toBe(false);

    const imageStyle = image.getAttribute("style");
    model.measureImage();
    flush();

    expect(image.getAttribute("style")).toBe(imageStyle);

    model.zoomTo(0);
    flush();

    expect(model.zoomed).toBe(false);
    expect(model.getImageStyle()).toBeUndefined();
    expect(image.getAttribute("style") ?? "").not.toContain("width: 1000px");

    // Pannable gesture and keyboard steps.
    model.zoomTo(1);
    flush();
    const pointerEvent = function pointerEvent(
        pointerId: number,
        clientX: number,
        clientY: number,
      ): {
        readonly clientX: number;
        readonly clientY: number;
        readonly currentTarget: LockedHTMLImageElement;
        readonly pointerId: number;
        readonly preventDefault: ReturnType<typeof vi.fn>;
      } {
        return {
          clientX,
          clientY,
          currentTarget: image,
          pointerId,
          preventDefault: vi.fn(),
        };
      },
      capture = vi.fn(),
      release = vi.fn();
    let hasCapture = true;
    Reflect.set(image, "setPointerCapture", capture);
    Reflect.set(image, "hasPointerCapture", () => hasCapture);
    Reflect.set(image, "releasePointerCapture", release);

    model.panStep("left");
    model.panStep("right");
    model.panStep("up");
    model.panStep("down");
    flush();
    const styleAfterPan = model.getImageStyle()?.transform;

    expect(styleAfterPan).toBeTypeOf("string");

    const down = pointerEvent(1, 50, 40);
    model.onImagePointerDown(down as never);
    flush();

    expect(down.preventDefault).toHaveBeenCalled();
    expect(capture).toHaveBeenCalledWith(1);
    expect(model.imageWrapClassName).toContain(
      "image-popover-image-wrap--dragging",
    );

    model.onImagePointerMove(pointerEvent(2, 70, 60) as never);
    model.onImagePointerMove(pointerEvent(1, 70, 60) as never);
    flush();
    const movedTransform = model.getImageStyle()?.transform;

    expect(movedTransform).not.toBe(styleAfterPan);

    model.onImagePointerUp(pointerEvent(2, 70, 60) as never);
    model.onImagePointerUp(pointerEvent(1, 70, 60) as never);
    flush();

    expect(release).toHaveBeenCalledWith(1);
    expect(model.imageWrapClassName).not.toContain(
      "image-popover-image-wrap--dragging",
    );

    hasCapture = false;
    model.onImagePointerDown(pointerEvent(3, 0, 0) as never);
    flush();
    model.onImagePointerUp(pointerEvent(3, 0, 0) as never);
    flush();

    expect(release).toHaveBeenCalledTimes(1);

    // Toggle zoom and reset.
    model.resetZoom();
    flush();

    expect(model.zoomed).toBe(false);

    model.onImagePointerDown(pointerEvent(4, 0, 0) as never);

    expect(capture).toHaveBeenCalledTimes(2);

    model.toggleZoom({ clientX: 150, clientY: 100 });
    flush();

    expect(model.zoomed).toBe(true);
    expect(model.zoomPercent).toBe(13);

    model.toggleZoom({ clientX: 150, clientY: 100 });
    flush();

    expect(model.zoomed).toBe(false);

    model.zoomOut();
    flush();

    expect(model.zoomed).toBe(false);

    model.zoomTo(1);
    flush();
    model.zoomOut();
    flush();

    expect(model.zoomed).toBe(true);
    expect(model.zoomPercent).toBe(40);

    model.resetZoom();
    flush();

    expect(model.zoomed).toBe(false);

    // Guard branches and missing references.
    state.setFullLoaded(false);
    flush();
    model.zoomTo(1);
    flush();

    expect(model.zoomed).toBe(false);

    state.setFullLoaded(true);
    flush();
    model.zoomTo(1);
    flush();

    expect(model.zoomed).toBe(true);

    const wheel = function wheel(deltaY: number): WheelEvent {
      const event = new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        deltaY,
      });
      image.dispatchEvent(event);
      return event;
    };
    state.setFullLoaded(false);
    flush();
    const blockedWheel = wheel(-100);

    expect(blockedWheel.defaultPrevented).toBe(true);
    expect(model.zoomed).toBe(true);

    state.setFullLoaded(true);
    flush();
    wheel(-100);
    flush();

    expect(model.zoomed).toBe(true);

    wheel(100);
    flush();

    expect(model.zoomed).toBe(true);
    expect(model.zoomPercent).toBe(40);

    state.setHasImage(false);
    flush();
    model.zoomTo(1);

    expect(model.zoomed).toBe(false);

    state.setHasImage(true);
    state.setFullLoaded(true);
    flush();

    // Switching notes resets zoom.
    model.zoomTo(1);
    flush();

    expect(model.zoomed).toBe(true);

    state.setNoteKey(1);
    flush();

    expect(model.zoomed).toBe(true);

    state.setNoteKey(2);
    flush();

    expect(model.zoomed).toBe(false);
    expect(model.getImageStyle()).toBeUndefined();

    model.imageRef.current = image;
    model.zoomTo(1);
    flush();
    model.onImagePointerDown(pointerEvent(9, 0, 0) as never);
    flush();
    model.imageRef.current = null;
    model.onImagePointerMove(pointerEvent(9, 10, 10) as never);
    flush();
    model.onImagePointerUp(pointerEvent(9, 10, 10) as never);
    model.zoomIn();
    model.resetZoom();
    model.measureImage();
    flush();

    expect(model.zoomed).toBe(false);

    model.imageWrapRef.current = null;
    state.setDisplayedSrc("/no-wrap.jpg");
    flush();
    state.setDisplayedSrc(undefined);
    flush();

    fakeResizeObserver.instances[0]?.disconnect();
    unmount();
    vi.stubGlobal("ResizeObserver", originalResizeObserver);
  });

  test("handles unavailable zoom targets and missing viewport geometry", () => {
    expect.hasAssertions();

    const originalResizeObserver = globalThis.ResizeObserver;
    vi.stubGlobal("ResizeObserver", originalResizeObserver);
    const { state, unmount } = createHarness(),
      { model } = state;
    if (!model || !state.image || !state.wrap) {
      throw new Error("pan zoom harness did not mount");
    }
    state.setHasImage(true);
    state.setFullLoaded(true);
    state.setSrc("/img.jpg");
    state.setDisplayedSrc("/img.jpg");
    flush();

    expect(model.actualSize.title).toBe("The image's size is not known yet");

    model.zoomIn();
    flush();

    expect(model.zoomed).toBe(false);

    model.toggleZoom({ clientX: 15, clientY: 15 });
    flush();

    expect(model.zoomed).toBe(false);

    model.panStep("left");
    model.onImagePointerDown({
      clientX: 0,
      clientY: 0,
      currentTarget: state.image,
      pointerId: 1,
      preventDefault: vi.fn(),
    } as never);

    expect(model.pannable).toBe(false);

    Object.defineProperty(state.image, "naturalWidth", {
      configurable: true,
      value: 1000,
    });
    Object.defineProperty(state.image, "naturalHeight", {
      configurable: true,
      value: 500,
    });
    Reflect.set(state.image, "getBoundingClientRect", () =>
      makeRect(0, 100, 50),
    );
    model.measureImage();
    flush();
    model.zoomTo(1);
    flush();

    expect(model.zoomed).toBe(true);

    state.setHasImage(false);
    flush();

    expect(model.actualSize.title).toBe("Image unavailable");

    state.setDisplayedSrc(undefined);
    flush();
    unmount();
    vi.stubGlobal("ResizeObserver", originalResizeObserver);
  });
});
