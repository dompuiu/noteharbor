import type { CSSProperties } from "react";
import PERCENT_SCALE from "./percent";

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

type ImageWrapStyle = CSSProperties & {
  readonly "--image-popover-fit-height": string;
  readonly "--image-popover-fit-width": string;
};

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
  // Zoom stops as multiples of the fitted image, not of its natural pixels. A
  // Scan that arrives much larger than the plate therefore steps up from the
  // Size the reader already sees instead of jumping straight to 1:1.
  POPOVER_ZOOM_LEVELS = [
    1,
    ZOOM_ONE_AND_QUARTER,
    ZOOM_ONE_AND_HALF,
    2,
    ZOOM_TRIPLE,
    ZOOM_QUADRUPLE,
  ],
  ZOOM_EPSILON = 0.001,
  // Measurements mostly repeat the size already in state, so returning the
  // Current object keeps React from re-rendering for an unchanged rect.
  isSameSize = function isSameSize(left: Size, right: Size): boolean {
    return left.width === right.width && left.height === right.height;
  },
  getFitScale = function getFitScale(naturalSize: Size, fitSize: Size): number {
    if (naturalSize.width <= 0 || fitSize.width <= 0) {
      return 0;
    }

    return fitSize.width / naturalSize.width;
  },
  getShownScale = function getShownScale(
    isZoomed: boolean,
    zoomScale: number,
    fitScale: number,
  ): number {
    if (isZoomed) {
      return zoomScale;
    }
    return fitScale;
  },
  getScaledSize = function getScaledSize(
    naturalSize: Size,
    zoomScale: number,
  ): Size {
    return {
      height: naturalSize.height * zoomScale,
      width: naturalSize.width * zoomScale,
    };
  },
  getOverflow = function getOverflow(scaled: number, viewport: number): number {
    return Math.max(0, scaled - viewport);
  },
  isPannable = function isPannable(
    isZoomed: boolean,
    overflowX: number,
    overflowY: number,
  ): boolean {
    if (!isZoomed) {
      return false;
    }

    return overflowX > 0 || overflowY > 0;
  },
  getMaxZoomScale = function getMaxZoomScale(fitScale: number): number {
    return fitScale * (POPOVER_ZOOM_LEVELS.at(-1) ?? 0);
  },
  canZoomInFrom = function canZoomInFrom(options: CanZoomInOptions): boolean {
    if (!options.hasImage || !options.fullLoaded || options.fitScale <= 0) {
      return false;
    }

    if (!options.zoomed) {
      return true;
    }

    return options.zoomScale < options.maxZoomScale;
  },
  // Until the target full scan is ready, show its thumbnail over the plate
  // Already on screen. Paging then answers the key immediately instead of
  // Holding a stale image while a multi-MB decode runs.
  shouldShowThumb = function shouldShowThumb({
    fullLoaded,
    hasImage,
    src,
    thumb,
    zoomed,
  }: {
    readonly fullLoaded: boolean;
    readonly hasImage: boolean;
    readonly src: string | undefined;
    readonly thumb: string | undefined;
    readonly zoomed: boolean;
  }): boolean {
    if (!hasImage || fullLoaded || zoomed) {
      return false;
    }

    return Boolean(thumb) && thumb !== src;
  },
  getZoomPercent = function getZoomPercent(
    hasImage: boolean,
    isFullLoaded: boolean,
    shownScale: number,
  ): number {
    if (!hasImage || !isFullLoaded || !shownScale) {
      return 0;
    }

    return Math.round(shownScale * PERCENT_SCALE);
  },
  getImageWrapClassName = function getImageWrapClassName(
    options: ImageWrapClassNameOptions,
  ): string {
    const names = ["image-popover-image-wrap"];

    if (options.showThumb) {
      names.push("image-popover-image-wrap--warming");
    }
    if (options.zoomed) {
      names.push("image-popover-image-wrap--zoomed");
    }
    if (options.pannable) {
      names.push("image-popover-image-wrap--pannable");
    }
    if (options.isDragging) {
      names.push("image-popover-image-wrap--dragging");
    }

    return names.join(" ");
  },
  // The recessed mat is sized from the measured fit box, so the image-wrap
  // Always exposes that box through custom properties. When zoomed, the wrap
  // Also keeps the fit height: choosing 1:1 or stepping the ladder crops inside
  // The same frame instead of resizing the room.
  getImageWrapStyle = function getImageWrapStyle(
    hasImage: boolean,
    isZoomed: boolean,
    fitSize: Size,
  ): ImageWrapStyle | undefined {
    if (!hasImage || !fitSize.height || !fitSize.width) {
      return undefined;
    }
    const fitProperties = {
      "--image-popover-fit-height": `${fitSize.height}px`,
      "--image-popover-fit-width": `${fitSize.width}px`,
    };
    if (isZoomed) {
      return { ...fitProperties, height: `${fitSize.height}px` };
    }
    return fitProperties;
  },
  // The lifted plate is sized and placed from state, so the fit measurement can
  // Strip the lift for one read and put the same attribute back before it
  // Returns.
  getImageStyle = function getImageStyle(
    isZoomed: boolean,
    scaledSize: Size,
    offset: Offset,
  ): CSSProperties | undefined {
    if (!isZoomed || !scaledSize.width || !scaledSize.height) {
      return undefined;
    }

    return {
      height: `${scaledSize.height}px`,
      left: 0,
      maxHeight: "none",
      maxWidth: "none",
      position: "absolute",
      top: 0,
      transform: `translate(${offset.x}px, ${offset.y}px)`,
      width: `${scaledSize.width}px`,
    };
  },
  // The 1:1 segment asks one question in four names: has the scan a measured
  // Fit, is that fit already actual size, has the reader zoomed off it, and what
  // Should the segment say. One state keeps its pressed mark, its inert case and
  // Its title in step.
  actualSizeTitleAtFit = function actualSizeTitleAtFit(
    isInert: boolean,
    isPressed: boolean,
  ): string {
    if (isInert || isPressed) {
      return "The image already shows one image pixel per screen pixel";
    }
    return "Show the image at one image pixel per screen pixel";
  },
  getActualSizeStateAtFit = function getActualSizeStateAtFit(
    isPressed: boolean,
    fitScale: number,
    isZoomed: boolean,
  ): ActualSizeState {
    // A fit that is already 1:1 leaves the stop nothing to do until the reader
    // Zooms past it; then it returns to actual size instead of sitting dead.
    const isInert = fitScale >= 1 - ZOOM_EPSILON && !isZoomed;

    return {
      inert: isInert,
      pressed: isPressed,
      title: actualSizeTitleAtFit(isInert, isPressed),
    };
  },
  getActualSizeState = function getActualSizeState(
    options: ActualSizeStateOptions,
  ): ActualSizeState {
    const pressed =
        options.zoomed && Math.abs(options.scale - 1) < ZOOM_EPSILON,
      unavailable = { inert: true, pressed };
    if (!options.hasImage) {
      return { ...unavailable, title: "Image unavailable" };
    }
    if (!options.fullLoaded) {
      return { ...unavailable, title: "The image is still loading" };
    }
    if (options.fitScale <= 0) {
      return {
        ...unavailable,
        title: "The image's size is not known yet",
      };
    }
    return getActualSizeStateAtFit(pressed, options.fitScale, options.zoomed);
  },
  imagePanZoomLayoutModule = {
    POPOVER_ZOOM_LEVELS,
    ZOOM_EPSILON,
    canZoomInFrom,
    getActualSizeState,
    getFitScale,
    getImageStyle,
    getImageWrapClassName,
    getImageWrapStyle,
    getMaxZoomScale,
    getOverflow,
    getScaledSize,
    getShownScale,
    getZoomPercent,
    isPannable,
    sameSize: isSameSize,
    shouldShowThumb,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type { ActualSizeState, Offset, Size, ViewportPoint };

export default imagePanZoomLayoutModule;
