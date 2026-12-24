import type { Offset, Size } from "./image-pan-zoom-layout";

interface ClampOffsetOptions {
  readonly naturalSize: Size;
  readonly viewportSize: Size;
  readonly zoomScale: number;
}

interface ClampOffsetHelpers {
  readonly clampOffset: (
    nextOffset: Offset,
    scale?: number,
    size?: Size,
  ) => Offset;
  readonly effectiveOffsetFor: (nextOffset: Offset, scale: number) => Offset;
}

interface OffsetOverrides {
  readonly scale?: number;
  readonly size?: Size;
}

// Offset clamping keeps the zoomed plate inside the well and centres any axis
// That has no overflow.
const clampAxis = function clampAxis(
    value: number,
    scaled: number,
    viewport: number,
  ): number {
    if (scaled <= viewport) {
      return (viewport - scaled) / 2;
    }
    return Math.min(0, Math.max(viewport - scaled, value));
  },
  clampOffsetResolved = function clampOffsetResolved(
    options: ClampOffsetOptions,
    nextOffset: Offset,
    overrides: OffsetOverrides = {},
  ): Offset {
    const scale = overrides.scale ?? options.zoomScale,
      size = overrides.size ?? options.viewportSize,
      scaledWidth = options.naturalSize.width * scale,
      scaledHeight = options.naturalSize.height * scale;

    return {
      x: clampAxis(nextOffset.x, scaledWidth, size.width),
      y: clampAxis(nextOffset.y, scaledHeight, size.height),
    };
  },
  createEffectiveOffsetFor = function createEffectiveOffsetFor(
    clampOffset: ClampOffsetHelpers["clampOffset"],
  ): ClampOffsetHelpers["effectiveOffsetFor"] {
    return function effectiveOffsetFor(
      nextOffset: Offset,
      scale: number,
    ): Offset {
      if (scale) {
        return clampOffset(nextOffset, scale);
      }
      return nextOffset;
    };
  },
  createClampOffset = function createClampOffset(
    options: ClampOffsetOptions,
  ): ClampOffsetHelpers {
    const clampOffset = function clampOffset(
      nextOffset: Offset,
      scale = options.zoomScale,
      size = options.viewportSize,
    ): Offset {
      return clampOffsetResolved(options, nextOffset, { scale, size });
    };

    return {
      clampOffset,
      effectiveOffsetFor: createEffectiveOffsetFor(clampOffset),
    };
  },
  imagePanZoomGeometryModule = {
    createClampOffset,
  };

export default imagePanZoomGeometryModule;
