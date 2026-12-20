import type { CSSProperties } from "react";

export interface Size {
  width: number;
  height: number;
}

export interface Offset {
  x: number;
  y: number;
}

export interface ViewportPoint {
  clientX: number;
  clientY: number;
}

export interface ActualSizeState {
  inert: boolean;
  pressed: boolean;
  title: string;
}

import { PERCENT_SCALE } from "./percent";

const ZOOM_ONE_AND_QUARTER = 1.25,
  ZOOM_ONE_AND_HALF = 1.5,
  ZOOM_TRIPLE = 3,
  ZOOM_QUADRUPLE = 4,
  // Zoom stops as multiples of the fitted image, not of its natural pixels. A
  // scan that arrives much larger than the plate therefore steps up from the
  // size the reader already sees instead of jumping straight to 1:1.
  POPOVER_ZOOM_LEVELS = [
    1,
    ZOOM_ONE_AND_QUARTER,
    ZOOM_ONE_AND_HALF,
    2,
    ZOOM_TRIPLE,
    ZOOM_QUADRUPLE,
  ],
  ZOOM_EPSILON = 0.001;
export { POPOVER_ZOOM_LEVELS, ZOOM_EPSILON };

// Measurements mostly repeat the size already in state, so returning the
// current object keeps React from re-rendering for an unchanged rect.
export function sameSize(left: Size, right: Size): boolean {
  return left.width === right.width && left.height === right.height;
}

export function getFitScale(naturalSize: Size, fitSize: Size): number {
  if (naturalSize.width <= 0 || fitSize.width <= 0) {
    return 0;
  }

  return fitSize.width / naturalSize.width;
}

export function getShownScale(
  zoomed: boolean,
  zoomScale: number,
  fitScale: number,
): number {
  return zoomed ? zoomScale : fitScale;
}

export function getScaledSize(naturalSize: Size, zoomScale: number): Size {
  return {
    width: naturalSize.width * zoomScale,
    height: naturalSize.height * zoomScale,
  };
}

export function getOverflow(scaled: number, viewport: number): number {
  return Math.max(0, scaled - viewport);
}

export function isPannable(
  zoomed: boolean,
  overflowX: number,
  overflowY: number,
): boolean {
  if (!zoomed) {
    return false;
  }

  return overflowX > 0 || overflowY > 0;
}

export function getMaxZoomScale(fitScale: number): number {
  return fitScale * (POPOVER_ZOOM_LEVELS.at(-1) ?? 0);
}

export function canZoomInFrom({
  fitScale,
  fullLoaded,
  hasImage,
  maxZoomScale,
  zoomScale,
  zoomed,
}: {
  fitScale: number;
  fullLoaded: boolean;
  hasImage: boolean;
  maxZoomScale: number;
  zoomScale: number;
  zoomed: boolean;
}): boolean {
  if (!hasImage || !fullLoaded || fitScale <= 0) {
    return false;
  }

  if (!zoomed) {
    return true;
  }

  return zoomScale < maxZoomScale;
}

// Until the target full scan is ready, show its thumbnail over the plate
// already on screen. Paging then answers the key immediately instead of
// holding a stale image while a multi-MB decode runs.
export function shouldShowThumb({
  fullLoaded,
  hasImage,
  src,
  thumb,
  zoomed,
}: {
  fullLoaded: boolean;
  hasImage: boolean;
  src: string | null;
  thumb: string | null;
  zoomed: boolean;
}): boolean {
  if (!hasImage || fullLoaded || zoomed) {
    return false;
  }

  return Boolean(thumb) && thumb !== src;
}

export function getZoomPercent(
  hasImage: boolean,
  fullLoaded: boolean,
  shownScale: number,
): number {
  if (!hasImage || !fullLoaded || !shownScale) {
    return 0;
  }

  return Math.round(shownScale * PERCENT_SCALE);
}

export function getImageWrapClassName({
  isDragging,
  pannable,
  showThumb,
  zoomed,
}: {
  isDragging: boolean;
  pannable: boolean;
  showThumb: boolean;
  zoomed: boolean;
}): string {
  const names = ["image-popover-image-wrap"];

  if (showThumb) {
    names.push("image-popover-image-wrap--warming");
  }

  if (zoomed) {
    names.push("image-popover-image-wrap--zoomed");
  }

  if (pannable) {
    names.push("image-popover-image-wrap--pannable");
  }

  if (isDragging) {
    names.push("image-popover-image-wrap--dragging");
  }

  return names.join(" ");
}

// The zoomed plate keeps the well at the fit box the reader already sees, so
// choosing 1:1 or stepping the ladder crops inside the same frame instead of
// resizing the room. The well sets only that height; the stage keeps supplying
// its width.
export function getImageWrapStyle(
  zoomed: boolean,
  fitSize: Size,
): CSSProperties | undefined {
  if (!zoomed || !fitSize.height) {
    return undefined;
  }

  return { height: `${fitSize.height}px` };
}

// The lifted plate is sized and placed from state, so the fit measurement can
// strip the lift for one read and put the same attribute back before it
// returns.
export function getImageStyle(
  zoomed: boolean,
  scaledSize: Size,
  offset: Offset,
): CSSProperties | undefined {
  if (!zoomed || !scaledSize.width || !scaledSize.height) {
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
}

// The 1:1 segment asks one question in four names: has the scan a measured
// fit, is that fit already actual size, has the reader zoomed off it, and what
// should the segment say. One state keeps its pressed mark, its inert case and
// its title in step.
export function getActualSizeState({
  fitScale,
  fullLoaded,
  hasImage,
  scale,
  zoomed,
}: {
  fitScale: number;
  fullLoaded: boolean;
  hasImage: boolean;
  scale: number;
  zoomed: boolean;
}): ActualSizeState {
  const pressed = zoomed && Math.abs(scale - 1) < ZOOM_EPSILON;

  if (!hasImage) {
    return { inert: true, pressed, title: "Image unavailable" };
  }

  if (!fullLoaded) {
    return { inert: true, pressed, title: "The image is still loading" };
  }

  if (fitScale <= 0) {
    return {
      inert: true,
      pressed,
      title: "The image's size is not known yet",
    };
  }

  {
    const atFit = fitScale >= 1 - ZOOM_EPSILON,
      // A fit that is already 1:1 leaves the stop nothing to do until the reader
      // zooms past it; then it returns to actual size instead of sitting dead.
      inert = atFit && !zoomed;

    return {
      inert,
      pressed,
      title:
        inert || pressed
          ? "The image already shows one image pixel per screen pixel"
          : "Show the image at one image pixel per screen pixel",
    };
  }
}
