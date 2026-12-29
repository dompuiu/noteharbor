/* oxlint-disable typescript/prefer-readonly-parameter-types -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import imagePanZoomLayoutModule, { type Size } from "./image-pan-zoom-layout";
import domTypeGuards from "./dom-guards";

interface PlateResizeOptions {
  readonly imageWrap: LockedHTMLDivElement;
  readonly measurePlate: (isIncludeImage: boolean) => void;
  readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
}

const { ZOOM_EPSILON } = imagePanZoomLayoutModule,
  noopCleanupSolid = (): void => undefined,
  measureBoxRectSolid = function measureBoxRectSolid(
    imageSolid: LockedHTMLImageElement,
    isZoomedNowSolid: boolean,
  ): DOMRect {
    if (!isZoomedNowSolid) {
      return imageSolid.getBoundingClientRect();
    }
    const inlineStyleSolid = imageSolid.getAttribute("style") ?? "";
    imageSolid.removeAttribute("style");
    try {
      return imageSolid.getBoundingClientRect();
    } finally {
      imageSolid.setAttribute("style", inlineStyleSolid);
    }
  },
  faceFitScaleForSolid = function faceFitScaleForSolid(
    naturalSolid: Size,
    fittedSolid: Size,
  ): number {
    if (naturalSolid.width > 0) {
      return fittedSolid.width / naturalSolid.width;
    }
    return 0;
  },
  observePlateResizeSolid = function observePlateResizeSolid({
    imageWrap,
    measurePlate,
    overlayRef,
  }: PlateResizeOptions): () => void {
    if (typeof ResizeObserver === "undefined") {
      return noopCleanupSolid;
    }
    const overlaySolid = overlayRef.current,
      resizeObserverSolid = new ResizeObserver(() => {
        measurePlate(true);
      });
    resizeObserverSolid.observe(domTypeGuards.requireElement(imageWrap));
    if (overlaySolid) {
      resizeObserverSolid.observe(domTypeGuards.requireElement(overlaySolid));
    }
    return (): void => {
      resizeObserverSolid.disconnect();
    };
  },
  doesMarkSourceMeasuredSolid = function doesMarkSourceMeasuredSolid(
    lastMeasuredSourceReferenceSolid: LockedReferenceObject<string | undefined>,
    displayedSourceSolid: string,
  ): boolean {
    const isIncludeImageSolid =
      lastMeasuredSourceReferenceSolid.current !== displayedSourceSolid;
    lastMeasuredSourceReferenceSolid.current = displayedSourceSolid;
    return isIncludeImageSolid;
  },
  lowerZoomScaleSolid = function lowerZoomScaleSolid(
    ladderSolid: readonly number[],
    currentScaleSolid: number,
  ): number {
    const lowerScalesSolid = [...ladderSolid];
    lowerScalesSolid.reverse();
    return (
      lowerScalesSolid.find(
        (scaleSolid) => scaleSolid < currentScaleSolid - ZOOM_EPSILON,
      ) ?? 0
    );
  },
  imagePanZoomHelpersModuleSolid = {
    doesMarkSourceMeasured: doesMarkSourceMeasuredSolid,
    faceFitScaleFor: faceFitScaleForSolid,
    lowerZoomScale: lowerZoomScaleSolid,
    measureBoxRect: measureBoxRectSolid,
    noopCleanup: noopCleanupSolid,
    observePlateResize: observePlateResizeSolid,
  };

export default imagePanZoomHelpersModuleSolid;
