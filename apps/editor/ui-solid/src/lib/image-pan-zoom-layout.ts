/* oxlint-disable eslint/max-lines-per-function, import/no-named-export -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import PERCENT_SCALE from "./percent";

type ImageStyle = Readonly<Record<string, string>>;

interface Size {
  readonly width: number;
  readonly height: number;
}
interface Offset {
  readonly x: number;
  readonly y: number;
}
interface ViewportPoint {
  readonly clientX: number;
  readonly clientY: number;
}
interface ActualSizeState {
  readonly inert: boolean;
  readonly pressed: boolean;
  readonly title: string;
}
interface ActualSizeStateOptions {
  readonly fitScale: number;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
  readonly scale: number;
  readonly zoomed: boolean;
}
interface CanZoomInOptions {
  readonly fitScale: number;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
  readonly maxZoomScale: number;
  readonly zoomScale: number;
  readonly zoomed: boolean;
}
interface ImageWrapClassNameOptions {
  readonly isDragging: boolean;
  readonly pannable: boolean;
  readonly showThumb: boolean;
  readonly zoomed: boolean;
}

const ZOOM_ONE_AND_QUARTER = 1.25,
  ZOOM_ONE_AND_HALF = 1.5,
  ZOOM_TRIPLE = 3,
  ZOOM_QUADRUPLE = 4,
  POPOVER_ZOOM_LEVELS = [
    1,
    ZOOM_ONE_AND_QUARTER,
    ZOOM_ONE_AND_HALF,
    2,
    ZOOM_TRIPLE,
    ZOOM_QUADRUPLE,
  ],
  ZOOM_EPSILON = 0.001,
  isSameSizeSolid = function isSameSizeSolid(
    leftSolid: Size,
    rightSolid: Size,
  ): boolean {
    return (
      leftSolid.width === rightSolid.width &&
      leftSolid.height === rightSolid.height
    );
  },
  getFitScaleSolid = function getFitScaleSolid(
    naturalSizeSolid: Size,
    fitSizeSolid: Size,
  ): number {
    if (naturalSizeSolid.width <= 0 || fitSizeSolid.width <= 0) {
      return 0;
    }
    return fitSizeSolid.width / naturalSizeSolid.width;
  },
  getShownScaleSolid = function getShownScaleSolid(
    isZoomedSolid: boolean,
    zoomScaleSolid: number,
    fitScaleSolid: number,
  ): number {
    if (isZoomedSolid) {
      return zoomScaleSolid;
    }
    return fitScaleSolid;
  },
  getScaledSizeSolid = function getScaledSizeSolid(
    naturalSizeSolid: Size,
    zoomScaleSolid: number,
  ): Size {
    return {
      height: naturalSizeSolid.height * zoomScaleSolid,
      width: naturalSizeSolid.width * zoomScaleSolid,
    };
  },
  getOverflowSolid = function getOverflowSolid(
    scaledSolid: number,
    viewportSolid: number,
  ): number {
    return Math.max(0, scaledSolid - viewportSolid);
  },
  isPannableSolid = function isPannableSolid(
    isZoomedSolid: boolean,
    overflowXSolid: number,
    overflowYSolid: number,
  ): boolean {
    if (!isZoomedSolid) {
      return false;
    }
    return overflowXSolid > 0 || overflowYSolid > 0;
  },
  getMaxZoomScaleSolid = function getMaxZoomScaleSolid(
    fitScaleSolid: number,
  ): number {
    return fitScaleSolid * (POPOVER_ZOOM_LEVELS.at(-1) ?? 0);
  },
  canZoomInFromSolid = function canZoomInFromSolid(
    optionsSolid: CanZoomInOptions,
  ): boolean {
    if (
      !optionsSolid.hasImage ||
      !optionsSolid.fullLoaded ||
      optionsSolid.fitScale <= 0
    ) {
      return false;
    }
    if (!optionsSolid.zoomed) {
      return true;
    }
    return optionsSolid.zoomScale < optionsSolid.maxZoomScale;
  },
  shouldShowThumbSolid = function shouldShowThumbSolid(optionsSolid: {
    readonly fullLoaded: boolean;
    readonly hasImage: boolean;
    readonly src: string | undefined;
    readonly thumb: string | undefined;
    readonly zoomed: boolean;
  }): boolean {
    if (
      !optionsSolid.hasImage ||
      optionsSolid.fullLoaded ||
      optionsSolid.zoomed
    ) {
      return false;
    }
    return (
      Boolean(optionsSolid.thumb) && optionsSolid.thumb !== optionsSolid.src
    );
  },
  getZoomPercentSolid = function getZoomPercentSolid(
    hasImageSolid: boolean,
    isFullLoadedSolid: boolean,
    shownScaleSolid: number,
  ): number {
    if (!hasImageSolid || !isFullLoadedSolid || !shownScaleSolid) {
      return 0;
    }
    return Math.round(shownScaleSolid * PERCENT_SCALE);
  },
  getImageWrapClassNameSolid = function getImageWrapClassNameSolid(
    optionsSolid: ImageWrapClassNameOptions,
  ): string {
    const namesSolid = ["image-popover-image-wrap"];
    if (optionsSolid.showThumb) {
      namesSolid.push("image-popover-image-wrap--warming");
    }
    if (optionsSolid.zoomed) {
      namesSolid.push("image-popover-image-wrap--zoomed");
    }
    if (optionsSolid.pannable) {
      namesSolid.push("image-popover-image-wrap--pannable");
    }
    if (optionsSolid.isDragging) {
      namesSolid.push("image-popover-image-wrap--dragging");
    }
    return namesSolid.join(" ");
  },
  getImageWrapStyleSolid = function getImageWrapStyleSolid(
    hasImageSolid: boolean,
    isZoomedSolid: boolean,
    fitSizeSolid: Size,
  ): ImageStyle | undefined {
    if (!hasImageSolid || !fitSizeSolid.height || !fitSizeSolid.width) {
      return undefined;
    }
    const fitPropertiesSolid = {
      "--image-popover-fit-height": `${fitSizeSolid.height}px`,
      "--image-popover-fit-width": `${fitSizeSolid.width}px`,
    };
    if (isZoomedSolid) {
      return { ...fitPropertiesSolid, height: `${fitSizeSolid.height}px` };
    }
    return fitPropertiesSolid;
  },
  getImageStyleSolid = function getImageStyleSolid(
    isZoomedSolid: boolean,
    scaledSizeSolid: Size,
    offsetSolid: Offset,
  ): ImageStyle | undefined {
    if (!isZoomedSolid || !scaledSizeSolid.width || !scaledSizeSolid.height) {
      return undefined;
    }
    return {
      height: `${scaledSizeSolid.height}px`,
      left: "0",
      maxHeight: "none",
      maxWidth: "none",
      position: "absolute",
      top: "0",
      transform: `translate(${offsetSolid.x}px, ${offsetSolid.y}px)`,
      width: `${scaledSizeSolid.width}px`,
    };
  },
  actualSizeTitleAtFitSolid = function actualSizeTitleAtFitSolid(
    isInertSolid: boolean,
    isPressedSolid: boolean,
  ): string {
    if (isInertSolid || isPressedSolid) {
      return "The image already shows one image pixel per screen pixel";
    }
    return "Show the image at one image pixel per screen pixel";
  },
  getActualSizeStateAtFitSolid = function getActualSizeStateAtFitSolid(
    isPressedSolid: boolean,
    fitScaleSolid: number,
    isZoomedSolid: boolean,
  ): ActualSizeState {
    const isInertSolid = fitScaleSolid >= 1 - ZOOM_EPSILON && !isZoomedSolid;
    return {
      inert: isInertSolid,
      pressed: isPressedSolid,
      title: actualSizeTitleAtFitSolid(isInertSolid, isPressedSolid),
    };
  },
  getActualSizeStateSolid = function getActualSizeStateSolid(
    optionsSolid: ActualSizeStateOptions,
  ): ActualSizeState {
    const pressedSolid =
        optionsSolid.zoomed && Math.abs(optionsSolid.scale - 1) < ZOOM_EPSILON,
      unavailableSolid = { inert: true, pressed: pressedSolid };
    if (!optionsSolid.hasImage) {
      return { ...unavailableSolid, title: "Image unavailable" };
    }
    if (!optionsSolid.fullLoaded) {
      return { ...unavailableSolid, title: "The image is still loading" };
    }
    if (optionsSolid.fitScale <= 0) {
      return {
        ...unavailableSolid,
        title: "The image's size is not known yet",
      };
    }
    return getActualSizeStateAtFitSolid(
      pressedSolid,
      optionsSolid.fitScale,
      optionsSolid.zoomed,
    );
  },
  imagePanZoomLayoutModuleSolid = {
    POPOVER_ZOOM_LEVELS,
    ZOOM_EPSILON,
    canZoomInFrom: canZoomInFromSolid,
    getActualSizeState: getActualSizeStateSolid,
    getFitScale: getFitScaleSolid,
    getImageStyle: getImageStyleSolid,
    getImageWrapClassName: getImageWrapClassNameSolid,
    getImageWrapStyle: getImageWrapStyleSolid,
    getMaxZoomScale: getMaxZoomScaleSolid,
    getOverflow: getOverflowSolid,
    getScaledSize: getScaledSizeSolid,
    getShownScale: getShownScaleSolid,
    getZoomPercent: getZoomPercentSolid,
    isPannable: isPannableSolid,
    sameSize: isSameSizeSolid,
    shouldShowThumb: shouldShowThumbSolid,
  };

export type { ActualSizeState, ImageStyle, Offset, Size, ViewportPoint };
export default imagePanZoomLayoutModuleSolid;
