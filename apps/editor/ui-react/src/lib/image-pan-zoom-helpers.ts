import imagePanZoomLayoutModule, { type Size } from "./image-pan-zoom-layout";
import domTypeGuards from "./dom-guards";

interface PlateResizeOptions {
  readonly imageWrap: LockedHTMLDivElement;
  readonly measurePlate: (isIncludeImage: boolean) => void;
  readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
}

const { ZOOM_EPSILON } = imagePanZoomLayoutModule,
  noopCleanup = function noopCleanup(): void {},
  measureBoxRect = function measureBoxRect(
    image: LockedHTMLImageElement,
    isZoomedNow: boolean,
  ): DOMRect {
    if (!isZoomedNow) {
      return image.getBoundingClientRect();
    }
    const inlineStyle = image.getAttribute("style") ?? "";
    image.removeAttribute("style");
    try {
      return image.getBoundingClientRect();
    } finally {
      image.setAttribute("style", inlineStyle);
    }
  },
  faceFitScaleFor = function faceFitScaleFor(
    natural: Size,
    fitted: Size,
  ): number {
    if (natural.width > 0) {
      return fitted.width / natural.width;
    }
    return 0;
  },
  observePlateResize = function observePlateResize({
    imageWrap,
    measurePlate,
    overlayRef,
  }: PlateResizeOptions): () => void {
    if (typeof ResizeObserver === "undefined") {
      return noopCleanup;
    }
    const overlay = overlayRef.current,
      resizeObserver = new ResizeObserver(() => {
        measurePlate(true);
      });
    resizeObserver.observe(domTypeGuards.requireElement(imageWrap));
    if (overlay) {
      resizeObserver.observe(domTypeGuards.requireElement(overlay));
    }
    return () => {
      resizeObserver.disconnect();
    };
  },
  doesMarkSourceMeasured = function doesMarkSourceMeasured(
    lastMeasuredSourceReference: { readonly current: string | undefined },
    displayedSource: string,
  ): boolean {
    const isIncludeImage =
      lastMeasuredSourceReference.current !== displayedSource;
    Reflect.set(lastMeasuredSourceReference, "current", displayedSource);
    return isIncludeImage;
  },
  lowerZoomScale = function lowerZoomScale(
    ladder: readonly number[],
    currentScale: number,
  ): number {
    const lowerScales = [...ladder];
    lowerScales.reverse();
    return (
      lowerScales.find((scale) => scale < currentScale - ZOOM_EPSILON) ?? 0
    );
  },
  imagePanZoomHelpersModule = {
    doesMarkSourceMeasured,
    faceFitScaleFor,
    lowerZoomScale,
    measureBoxRect,
    noopCleanup,
    observePlateResize,
  };

export default imagePanZoomHelpersModule;
