import { act, renderHook } from "@testing-library/react";
import useImagePanZoom from "../../src/lib/use-image-pan-zoom";
import { vi } from "vitest";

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

interface PanZoomProperties {
  readonly displayedSrc: string | undefined;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
}

interface RenderedPanZoom {
  readonly rerender: (properties?: PanZoomProperties) => void;
  readonly result: { readonly current: PanZoomView };
  readonly unmount: () => void;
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
  panZoomInitialProperties = {
    displayedSrc: undefined as string | undefined,
    fullLoaded: true,
    hasImage: true,
  },
  makePanImage = function makePanImage(): LockedHTMLImageElement {
    const image = document.createElement("img");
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
    return image;
  },
  makePanElements = function makePanElements(): {
    readonly image: LockedHTMLImageElement;
    readonly overlay: LockedHTMLDivElement;
    readonly wrapper: LockedHTMLDivElement;
  } {
    const overlay = document.createElement("div"),
      wrapper = document.createElement("div"),
      image = makePanImage();
    wrapper.getBoundingClientRect = (): DOMRect =>
      plate(WRAPPER_WIDTH, WRAPPER_HEIGHT);
    return { image, overlay, wrapper };
  },
  renderPanZoom = function renderPanZoom(
    overlay: LockedHTMLDivElement,
  ): RenderedPanZoom {
    const overlayReference = { current: overlay };
    return renderHook(
      (properties: PanZoomProperties): PanZoomView => {
        const returnValue = useImagePanZoom({
          displayedSrc: properties.displayedSrc,
          fullLoaded: properties.fullLoaded,
          hasImage: properties.hasImage,
          noteKey: 1,
          overlayRef: overlayReference,
          src: properties.displayedSrc,
          thumb: undefined,
        });
        return returnValue;
      },
      { initialProps: panZoomInitialProperties },
    );
  },
  setupPanZoom = function setupPanZoom(): SetupPanZoomResult {
    const { image, overlay, wrapper } = makePanElements(),
      rendered = renderPanZoom(overlay);

    return { ...rendered, image, wrapper };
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
  },
  useImagePanZoomSupport = {
    DRAG_OFFSET_X,
    DRAG_OFFSET_Y,
    PAN_STEP_PX,
    attachAndLoad,
    pointerEvent,
    pointerTarget,
    setupPanZoom,
    setupZoomedPlate,
    translation,
    zoomWithImageState,
  };

export default useImagePanZoomSupport;
