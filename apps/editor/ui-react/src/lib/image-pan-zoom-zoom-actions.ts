import imagePanZoomLayoutModule, {
  type Offset,
  type Size,
  type ViewportPoint,
} from "./image-pan-zoom-layout";
import imagePanZoomHelpersModule from "./image-pan-zoom-helpers";

interface ZoomActionsDependencies {
  readonly anchorInViewport: (event: ViewportPoint) => Offset | undefined;
  readonly clampOffset: (
    nextOffset: Offset,
    scale?: number,
    size?: Size,
  ) => Offset;
  readonly dragReference: LockedReferenceObject<unknown>;
  readonly fitScale: number;
  readonly fitSize: Size;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
  readonly liveViewportSize: () => Size;
  readonly offsetReference: LockedReferenceObject<Offset>;
  readonly setOffset: (value: Offset) => void;
  readonly setIsDragging: (isValue: boolean) => void;
  readonly setZoomScale: (value: number) => void;
  readonly syncViewportSize: (nextViewportSize: Size) => void;
  readonly zoomScale: number;
  readonly zoomed: boolean;
}

interface ZoomActions {
  readonly changeZoom: (direction: number, anchor?: Offset) => void;
  readonly resetZoom: () => void;
  readonly toggleZoom: (event: ViewportPoint) => void;
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly zoomTo: (nextScale: number, anchor?: Offset) => void;
}

const { lowerZoomScale } = imagePanZoomHelpersModule,
  { POPOVER_ZOOM_LEVELS, ZOOM_EPSILON } = imagePanZoomLayoutModule,
  useZoomActions = function useZoomActions({
    anchorInViewport,
    clampOffset,
    dragReference,
    fitScale,
    fitSize,
    fullLoaded,
    hasImage,
    liveViewportSize,
    offsetReference,
    setOffset,
    setIsDragging,
    setZoomScale,
    syncViewportSize,
    zoomScale,
    zoomed,
  }: ZoomActionsDependencies): ZoomActions {
    const resetZoom = function resetZoom(): void {
        setZoomScale(0);
        setOffset({ x: 0, y: 0 });
        setIsDragging(false);
        Reflect.set(dragReference, "current", undefined);
      },
      getNextZoomScale = function getNextZoomScale(direction: number): number {
        const ladder = POPOVER_ZOOM_LEVELS.map((level) => fitScale * level);
        let currentScale = fitScale;
        if (zoomed) {
          currentScale = zoomScale;
        }

        if (direction > 0) {
          return (
            ladder.find((scale) => scale > currentScale + ZOOM_EPSILON) ??
            currentScale
          );
        }

        return lowerZoomScale(ladder, currentScale);
      },
      zoomFromFit = function zoomFromFit(
        nextScale: number,
        point: Offset,
        viewport: Size,
      ): void {
        const fitOrigin = {
            x: (viewport.width - fitSize.width) / 2,
            y: (viewport.height - fitSize.height) / 2,
          },
          anchorPoint = {
            x: (point.x - fitOrigin.x) / fitScale,
            y: (point.y - fitOrigin.y) / fitScale,
          };

        setZoomScale(nextScale);
        setOffset(
          clampOffset(
            {
              x: viewport.width / 2 - anchorPoint.x * nextScale,
              y: viewport.height / 2 - anchorPoint.y * nextScale,
            },
            nextScale,
            viewport,
          ),
        );
      },
      zoomFromZoomed = function zoomFromZoomed(
        nextScale: number,
        point: Offset,
        viewport: Size,
      ): void {
        const currentOffset = offsetReference.current,
          naturalPoint = {
            x: (point.x - currentOffset.x) / zoomScale,
            y: (point.y - currentOffset.y) / zoomScale,
          };

        setZoomScale(nextScale);
        setOffset(
          clampOffset(
            {
              x: point.x - naturalPoint.x * nextScale,
              y: point.y - naturalPoint.y * nextScale,
            },
            nextScale,
            viewport,
          ),
        );
      },
      zoomAtScale = function zoomAtScale(
        nextScale: number,
        anchor: Offset | undefined,
      ): void {
        const viewport = liveViewportSize(),
          point = anchor ?? {
            x: viewport.width / 2,
            y: viewport.height / 2,
          };
        syncViewportSize(viewport);

        if (zoomed) {
          zoomFromZoomed(nextScale, point, viewport);
          return;
        }
        zoomFromFit(nextScale, point, viewport);
      },
      zoomTo = function zoomTo(nextScale: number, anchor?: Offset): void {
        if (!hasImage) {
          return;
        }

        if (!nextScale || nextScale <= fitScale + ZOOM_EPSILON) {
          resetZoom();
          return;
        }

        // A step up needs this scan's measured fit; a step back only needs the
        // Zoom already held, so it still works while the next scan loads.
        if (!fullLoaded || !fitScale) {
          return;
        }

        zoomAtScale(nextScale, anchor);
      },
      changeZoom = function changeZoom(
        direction: number,
        anchor?: Offset,
      ): void {
        zoomTo(getNextZoomScale(direction), anchor);
      },
      zoomIn = function zoomIn(): void {
        changeZoom(1);
      },
      zoomOut = function zoomOut(): void {
        changeZoom(-1);
      },
      toggleZoom = function toggleZoom(event: ViewportPoint): void {
        if (zoomed) {
          resetZoom();
          return;
        }

        changeZoom(1, anchorInViewport(event));
      };

    return {
      changeZoom,
      resetZoom,
      toggleZoom,
      zoomIn,
      zoomOut,
      zoomTo,
    };
  },
  imagePanZoomZoomActionsModule = {
    useZoomActions,
  };

export default imagePanZoomZoomActionsModule;
