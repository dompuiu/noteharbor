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

interface ZoomCommit {
  readonly offset: Offset;
  readonly viewport: Size;
}

interface ZoomTarget {
  readonly point: Offset;
  readonly viewport: Size;
}

const { lowerZoomScale } = imagePanZoomHelpersModule,
  { POPOVER_ZOOM_LEVELS, ZOOM_EPSILON } = imagePanZoomLayoutModule,
  resetZoom = function resetZoom(dependencies: ZoomActionsDependencies): void {
    dependencies.setZoomScale(0);
    dependencies.setOffset({ x: 0, y: 0 });
    dependencies.setIsDragging(false);
    Reflect.set(dependencies.dragReference, "current", undefined);
  },
  getNextZoomScale = function getNextZoomScale(
    dependencies: ZoomActionsDependencies,
    direction: number,
  ): number {
    const ladder = POPOVER_ZOOM_LEVELS.map(
      (level) => dependencies.fitScale * level,
    );
    let currentScale = dependencies.fitScale;

    if (dependencies.zoomed) {
      currentScale = dependencies.zoomScale;
    }
    if (direction > 0) {
      return (
        ladder.find((scale) => scale > currentScale + ZOOM_EPSILON) ??
        currentScale
      );
    }
    return lowerZoomScale(ladder, currentScale);
  },
  scalePoint = function scalePoint(
    point: Offset,
    origin: Offset,
    scale: number,
  ): Offset {
    return {
      x: (point.x - origin.x) / scale,
      y: (point.y - origin.y) / scale,
    };
  },
  commitZoom = function commitZoom(
    dependencies: ZoomActionsDependencies,
    nextScale: number,
    commit: ZoomCommit,
  ): void {
    dependencies.setZoomScale(nextScale);
    dependencies.setOffset(
      dependencies.clampOffset(commit.offset, nextScale, commit.viewport),
    );
  },
  zoomFromFit = function zoomFromFit(
    dependencies: ZoomActionsDependencies,
    nextScale: number,
    context: ZoomTarget,
  ): void {
    const fitOrigin = {
        x: (context.viewport.width - dependencies.fitSize.width) / 2,
        y: (context.viewport.height - dependencies.fitSize.height) / 2,
      },
      anchorPoint = scalePoint(context.point, fitOrigin, dependencies.fitScale),
      offset = {
        x: context.viewport.width / 2 - anchorPoint.x * nextScale,
        y: context.viewport.height / 2 - anchorPoint.y * nextScale,
      };

    commitZoom(dependencies, nextScale, {
      offset,
      viewport: context.viewport,
    });
  },
  zoomFromZoomed = function zoomFromZoomed(
    dependencies: ZoomActionsDependencies,
    nextScale: number,
    context: ZoomTarget,
  ): void {
    const currentOffset = dependencies.offsetReference.current,
      naturalPoint = scalePoint(
        context.point,
        currentOffset,
        dependencies.zoomScale,
      ),
      offset = {
        x: context.point.x - naturalPoint.x * nextScale,
        y: context.point.y - naturalPoint.y * nextScale,
      };
    commitZoom(dependencies, nextScale, {
      offset,
      viewport: context.viewport,
    });
  },
  zoomAtScale = function zoomAtScale(
    dependencies: ZoomActionsDependencies,
    nextScale: number,
    anchor?: Offset,
  ): void {
    const viewport = dependencies.liveViewportSize(),
      point = anchor ?? {
        x: viewport.width / 2,
        y: viewport.height / 2,
      };

    dependencies.syncViewportSize(viewport);

    if (dependencies.zoomed) {
      zoomFromZoomed(dependencies, nextScale, { point, viewport });
      return;
    }
    zoomFromFit(dependencies, nextScale, { point, viewport });
  },
  // A step up needs this scan's measured fit; a step back only needs the zoom
  // Already held, so it still works while the next scan loads.
  zoomToScale = function zoomToScale(
    dependencies: ZoomActionsDependencies,
    nextScale: number,
    anchor?: Offset,
  ): void {
    if (!dependencies.hasImage) {
      return;
    }
    if (!nextScale || nextScale <= dependencies.fitScale + ZOOM_EPSILON) {
      resetZoom(dependencies);
      return;
    }
    if (!dependencies.fullLoaded || !dependencies.fitScale) {
      return;
    }
    zoomAtScale(dependencies, nextScale, anchor);
  },
  changeZoomBy = function changeZoomBy(
    dependencies: ZoomActionsDependencies,
    direction: number,
    anchor?: Offset,
  ): void {
    zoomToScale(
      dependencies,
      getNextZoomScale(dependencies, direction),
      anchor,
    );
  },
  zoomInStep = function zoomInStep(
    dependencies: ZoomActionsDependencies,
  ): void {
    changeZoomBy(dependencies, 1);
  },
  zoomOutStep = function zoomOutStep(
    dependencies: ZoomActionsDependencies,
  ): void {
    changeZoomBy(dependencies, -1);
  },
  toggleZoomAt = function toggleZoomAt(
    dependencies: ZoomActionsDependencies,
    event: ViewportPoint,
  ): void {
    if (dependencies.zoomed) {
      resetZoom(dependencies);
      return;
    }
    changeZoomBy(dependencies, 1, dependencies.anchorInViewport(event));
  },
  createZoomViewActions = function createZoomViewActions(
    dependencies: ZoomActionsDependencies,
  ): Pick<ZoomActions, "changeZoom" | "resetZoom" | "toggleZoom" | "zoomTo"> {
    return {
      changeZoom: (direction, anchor): void => {
        changeZoomBy(dependencies, direction, anchor);
      },
      resetZoom: (): void => {
        resetZoom(dependencies);
      },
      toggleZoom: (event): void => {
        toggleZoomAt(dependencies, event);
      },
      zoomTo: (nextScale, anchor): void => {
        zoomToScale(dependencies, nextScale, anchor);
      },
    };
  },
  createZoomStepActions = function createZoomStepActions(
    dependencies: ZoomActionsDependencies,
  ): Pick<ZoomActions, "zoomIn" | "zoomOut"> {
    return {
      zoomIn: (): void => {
        zoomInStep(dependencies);
      },
      zoomOut: (): void => {
        zoomOutStep(dependencies);
      },
    };
  },
  useZoomActions = function useZoomActions(
    dependencies: ZoomActionsDependencies,
  ): ZoomActions {
    return {
      ...createZoomStepActions(dependencies),
      ...createZoomViewActions(dependencies),
    };
  },
  imagePanZoomZoomActionsModule = {
    useZoomActions,
  };

export default imagePanZoomZoomActionsModule;
