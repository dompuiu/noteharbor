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

// Offset clamping keeps the zoomed plate inside the well and centres any axis
// That has no overflow.
const createClampOffset = function createClampOffset({
    naturalSize,
    viewportSize,
    zoomScale,
  }: ClampOffsetOptions): ClampOffsetHelpers {
    const clampOffset = function clampOffset(
        nextOffset: Offset,
        scale = zoomScale,
        size = viewportSize,
      ): Offset {
        const scaledWidth = naturalSize.width * scale,
          scaledHeight = naturalSize.height * scale,
          minX = Math.min(0, size.width - scaledWidth),
          minY = Math.min(0, size.height - scaledHeight);

        let xValue = Math.min(0, Math.max(minX, nextOffset.x)),
          yValue = Math.min(0, Math.max(minY, nextOffset.y));
        if (scaledWidth <= size.width) {
          xValue = (size.width - scaledWidth) / 2;
        }

        if (scaledHeight <= size.height) {
          yValue = (size.height - scaledHeight) / 2;
        }
        return {
          x: xValue,
          y: yValue,
        };
      },
      effectiveOffsetFor = function effectiveOffsetFor(
        nextOffset: Offset,
        scale: number,
      ): Offset {
        if (scale) {
          return clampOffset(nextOffset);
        }
        return nextOffset;
      };

    return { clampOffset, effectiveOffsetFor };
  },
  imagePanZoomGeometryModule = {
    createClampOffset,
  };

export default imagePanZoomGeometryModule;
