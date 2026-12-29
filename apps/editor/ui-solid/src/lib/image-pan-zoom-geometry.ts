/* oxlint-disable eslint/max-lines-per-function -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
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

const clampAxisSolid = function clampAxisSolid(
    valueSolid: number,
    scaledSolid: number,
    viewportSolid: number,
  ): number {
    if (scaledSolid <= viewportSolid) {
      return (viewportSolid - scaledSolid) / 2;
    }
    return Math.min(0, Math.max(viewportSolid - scaledSolid, valueSolid));
  },
  clampOffsetResolvedSolid = function clampOffsetResolvedSolid(
    optionsSolid: ClampOffsetOptions,
    nextOffsetSolid: Offset,
    overrides: OffsetOverrides = {},
  ): Offset {
    const scaleSolid = overrides.scale ?? optionsSolid.zoomScale,
      sizeSolid = overrides.size ?? optionsSolid.viewportSize,
      scaledWidthSolid = optionsSolid.naturalSize.width * scaleSolid,
      scaledHeightSolid = optionsSolid.naturalSize.height * scaleSolid;
    return {
      x: clampAxisSolid(nextOffsetSolid.x, scaledWidthSolid, sizeSolid.width),
      y: clampAxisSolid(nextOffsetSolid.y, scaledHeightSolid, sizeSolid.height),
    };
  },
  createClampOffsetSolid = function createClampOffsetSolid(
    optionsSolid: ClampOffsetOptions,
  ): ClampOffsetHelpers {
    const clampOffsetSolid = function clampOffsetSolid(
        nextOffsetSolid: Offset,
        scaleSolid = optionsSolid.zoomScale,
        sizeSolid = optionsSolid.viewportSize,
      ): Offset {
        return clampOffsetResolvedSolid(optionsSolid, nextOffsetSolid, {
          scale: scaleSolid,
          size: sizeSolid,
        });
      },
      effectiveOffsetForSolid = function effectiveOffsetForSolid(
        nextOffsetSolid: Offset,
        scaleSolid: number,
      ): Offset {
        if (scaleSolid) {
          return clampOffsetSolid(nextOffsetSolid, scaleSolid);
        }
        return nextOffsetSolid;
      };
    return {
      clampOffset: clampOffsetSolid,
      effectiveOffsetFor: effectiveOffsetForSolid,
    };
  },
  imagePanZoomGeometryModuleSolid = {
    createClampOffset: createClampOffsetSolid,
  };

export default imagePanZoomGeometryModuleSolid;
