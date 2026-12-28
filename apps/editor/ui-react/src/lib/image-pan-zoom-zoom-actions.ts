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
  readonly imageReference: LockedReferenceObject<LockedHTMLImageElement | null>;
  readonly liveViewportSize: () => Size;
  readonly naturalSize: Size;
  readonly offsetReference: LockedReferenceObject<Offset>;
  readonly setOffset: (value: Offset) => void;
  readonly setIsDragging: (isValue: boolean) => void;
  readonly setZoomScale: (value: number) => void;
  readonly syncViewportSize: (nextViewportSize: Size) => void;
  readonly zoomFrameReference: LockedReferenceObject<number | undefined>;
  readonly zoomScale: number;
  readonly zoomScaleReference: LockedReferenceObject<number>;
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
  cancelZoomFrame = function cancelZoomFrame(
    dependencies: ZoomActionsDependencies,
  ): void {
    const frameId = dependencies.zoomFrameReference.current;
    if (frameId === undefined) {
      return;
    }
    cancelAnimationFrame(frameId);
    Reflect.set(dependencies.zoomFrameReference, "current", undefined);
  },
  clearZoomStyle = function clearZoomStyle(
    image: LockedHTMLImageElement,
  ): void {
    const imageStyle = image.style;
    Reflect.set(imageStyle, "height", "");
    Reflect.set(imageStyle, "left", "");
    Reflect.set(imageStyle, "maxHeight", "");
    Reflect.set(imageStyle, "maxWidth", "");
    Reflect.set(imageStyle, "position", "");
    Reflect.set(imageStyle, "top", "");
    Reflect.set(imageStyle, "transform", "");
    Reflect.set(imageStyle, "width", "");
  },
  setZoomStyle = function setZoomStyle(options: {
    readonly image: LockedHTMLImageElement;
    readonly naturalSize: Size;
    readonly nextScale: number;
    readonly offset: Offset;
  }): void {
    const { image, naturalSize, nextScale, offset } = options;
    Reflect.set(image.style, "height", `${naturalSize.height * nextScale}px`);
    Reflect.set(image.style, "left", "0px");
    Reflect.set(image.style, "maxHeight", "none");
    Reflect.set(image.style, "maxWidth", "none");
    Reflect.set(image.style, "position", "absolute");
    Reflect.set(image.style, "top", "0px");
    Reflect.set(
      image.style,
      "transform",
      `translate(${offset.x}px, ${offset.y}px)`,
    );
    Reflect.set(image.style, "width", `${naturalSize.width * nextScale}px`);
  },
  applyZoomStyle = function applyZoomStyle(
    dependencies: ZoomActionsDependencies,
    nextScale: number,
    offset: Offset,
  ): void {
    const image = dependencies.imageReference.current;
    if (image === null) {
      return;
    }
    if (nextScale <= 0) {
      clearZoomStyle(image);
      return;
    }
    setZoomStyle({
      image,
      naturalSize: dependencies.naturalSize,
      nextScale,
      offset,
    });
  },
  commitZoomStateNow = function commitZoomStateNow(
    dependencies: ZoomActionsDependencies,
    nextScale: number,
    offset: Offset,
  ): void {
    cancelZoomFrame(dependencies);
    Reflect.set(dependencies.zoomScaleReference, "current", nextScale);
    Reflect.set(dependencies.offsetReference, "current", offset);
    dependencies.setZoomScale(nextScale);
    dependencies.setOffset(offset);
  },
  resetZoom = function resetZoom(dependencies: ZoomActionsDependencies): void {
    Reflect.set(dependencies.dragReference, "current", undefined);
    applyZoomStyle(dependencies, 0, { x: 0, y: 0 });
    commitZoomStateNow(dependencies, 0, { x: 0, y: 0 });
    dependencies.setIsDragging(false);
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
    return { x: (point.x - origin.x) / scale, y: (point.y - origin.y) / scale };
  },
  commitZoom = function commitZoom(
    dependencies: ZoomActionsDependencies,
    nextScale: number,
    commit: ZoomCommit,
  ): void {
    const offset = dependencies.clampOffset(
      commit.offset,
      nextScale,
      commit.viewport,
    );
    applyZoomStyle(dependencies, nextScale, offset);
    commitZoomStateNow(dependencies, nextScale, offset);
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
      anchorPoint = scalePoint(context.point, fitOrigin, dependencies.fitScale);
    commitZoom(dependencies, nextScale, {
      offset: {
        x: context.viewport.width / 2 - anchorPoint.x * nextScale,
        y: context.viewport.height / 2 - anchorPoint.y * nextScale,
      },
      viewport: context.viewport,
    });
  },
  zoomFromZoomed = function zoomFromZoomed(
    dependencies: ZoomActionsDependencies,
    nextScale: number,
    context: ZoomTarget,
  ): void {
    const naturalPoint = scalePoint(
      context.point,
      dependencies.offsetReference.current,
      dependencies.zoomScale,
    );
    commitZoom(dependencies, nextScale, {
      offset: {
        x: context.point.x - naturalPoint.x * nextScale,
        y: context.point.y - naturalPoint.y * nextScale,
      },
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
  // A step up needs fit measurement; a step back works while the next scan loads.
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
  // oxlint-disable-next-line max-lines-per-function -- small action map
  useZoomActions = function useZoomActions(
    dependencies: ZoomActionsDependencies,
  ): ZoomActions {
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
      zoomIn: (): void => {
        changeZoomBy(dependencies, 1);
      },
      zoomOut: (): void => {
        changeZoomBy(dependencies, -1);
      },
      zoomTo: (nextScale, anchor): void => {
        zoomToScale(dependencies, nextScale, anchor);
      },
    };
  },
  imagePanZoomZoomActionsModule = {
    useZoomActions,
  };

export default imagePanZoomZoomActionsModule;
