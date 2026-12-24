import imagePanZoomLayoutModule, {
  type Offset,
  type Size,
  type ViewportPoint,
} from "./image-pan-zoom-layout";
import imagePanZoomHelpersModule from "./image-pan-zoom-helpers";

interface PlateMeasureDependencies {
  readonly imageReference: LockedReferenceObject<LockedHTMLImageElement | null>;
  readonly imageWrapReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly setFitSize: (update: (current: Size) => Size) => void;
  readonly setNaturalSize: (update: (current: Size) => Size) => void;
  readonly setViewportSize: (update: (current: Size) => Size) => void;
  readonly setZoomScale: (value: number) => void;
  readonly viewportSize: Size;
  readonly zoomScaleReference: LockedReferenceObject<number>;
}

interface PlateMeasures {
  readonly anchorInViewport: (event: ViewportPoint) => Offset | undefined;
  readonly liveViewportSize: () => Size;
  readonly measureImage: () => void;
  readonly measureViewport: () => void;
  readonly syncViewportSize: (nextViewportSize: Size) => void;
}

interface FitRectInput {
  readonly imageRect: LockedDOMRect;
  readonly natural: Size;
}

const { faceFitScaleFor, measureBoxRect } = imagePanZoomHelpersModule,
  { ZOOM_EPSILON, sameSize } = imagePanZoomLayoutModule,
  setSizeIfChanged = function setSizeIfChanged(
    setSize: (update: (current: Size) => Size) => void,
    nextSize: Size,
  ): void {
    setSize((current) => {
      if (sameSize(current, nextSize)) {
        return current;
      }
      return nextSize;
    });
  },
  getWrapRect = function getWrapRect(
    dependencies: PlateMeasureDependencies,
  ): DOMRect | undefined {
    const rect =
      dependencies.imageWrapReference.current?.getBoundingClientRect();

    if (rect !== undefined && rect.width > 0 && rect.height > 0) {
      return rect;
    }
    return undefined;
  },
  applyZoomClamp = function applyZoomClamp(
    dependencies: PlateMeasureDependencies,
    isZoomedNow: boolean,
    faceFitScale: number,
  ): void {
    // A face whose fit is larger than the retained zoom would leave the plate
    // Below its own fit, so clamp the retained scale up to this face's fit.
    if (
      isZoomedNow &&
      faceFitScale > 0 &&
      dependencies.zoomScaleReference.current < faceFitScale - ZOOM_EPSILON
    ) {
      dependencies.setZoomScale(faceFitScale);
    }
  },
  applyFitRect = function applyFitRect(
    dependencies: PlateMeasureDependencies,
    isZoomedNow: boolean,
    { imageRect, natural }: FitRectInput,
  ): void {
    const fitted = {
      height: imageRect.height,
      width: imageRect.width,
    };

    applyZoomClamp(dependencies, isZoomedNow, faceFitScaleFor(natural, fitted));
    setSizeIfChanged(dependencies.setFitSize, fitted);
  },
  measureFitBox = function measureFitBox(
    dependencies: PlateMeasureDependencies,
    image: LockedHTMLImageElement,
    natural: Size,
  ): void {
    const isZoomedNow = dependencies.zoomScaleReference.current > 0,
      imageRect = measureBoxRect(image, isZoomedNow);

    if (!imageRect.width || !imageRect.height) {
      return;
    }

    applyFitRect(dependencies, isZoomedNow, { imageRect, natural });
  },
  measureImage = function measureImage(
    dependencies: PlateMeasureDependencies,
  ): void {
    const image = dependencies.imageReference.current;

    if (!image) {
      return;
    }

    {
      const natural = {
        height: image.naturalHeight || 0,
        width: image.naturalWidth || 0,
      };
      setSizeIfChanged(dependencies.setNaturalSize, natural);
      measureFitBox(dependencies, image, natural);
    }
  },
  syncViewportSize = function syncViewportSize(
    dependencies: PlateMeasureDependencies,
    nextViewportSize: Size,
  ): void {
    setSizeIfChanged(dependencies.setViewportSize, nextViewportSize);
  },
  measureViewport = function measureViewport(
    dependencies: PlateMeasureDependencies,
  ): void {
    const imageWrapRect = getWrapRect(dependencies);

    if (!imageWrapRect) {
      return;
    }

    syncViewportSize(dependencies, {
      height: imageWrapRect.height,
      width: imageWrapRect.width,
    });
  },
  anchorInViewport = function anchorInViewport(
    dependencies: PlateMeasureDependencies,
    event: ViewportPoint,
  ): Offset | undefined {
    const imageWrapRect = getWrapRect(dependencies);

    if (!imageWrapRect) {
      return undefined;
    }

    return {
      x: event.clientX - imageWrapRect.left,
      y: event.clientY - imageWrapRect.top,
    };
  },
  liveViewportSize = function liveViewportSize(
    dependencies: PlateMeasureDependencies,
  ): Size {
    const imageWrapRect = getWrapRect(dependencies);

    if (imageWrapRect) {
      return { height: imageWrapRect.height, width: imageWrapRect.width };
    }
    return dependencies.viewportSize;
  },
  // Fit-box and viewport measurement helpers keep the painted plate and the
  // Image's natural size aligned with the current scan.
  usePlateMeasures = function usePlateMeasures(
    dependencies: PlateMeasureDependencies,
  ): PlateMeasures {
    return {
      anchorInViewport: (event) => anchorInViewport(dependencies, event),
      liveViewportSize: () => liveViewportSize(dependencies),
      measureImage: (): void => {
        measureImage(dependencies);
      },
      measureViewport: (): void => {
        measureViewport(dependencies);
      },
      syncViewportSize: (nextViewportSize): void => {
        syncViewportSize(dependencies, nextViewportSize);
      },
    };
  },
  imagePanZoomMeasureModule = {
    usePlateMeasures,
  };

export default imagePanZoomMeasureModule;
