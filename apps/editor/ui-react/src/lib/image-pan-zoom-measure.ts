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

const { faceFitScaleFor, measureBoxRect } = imagePanZoomHelpersModule,
  { ZOOM_EPSILON, sameSize } = imagePanZoomLayoutModule,
  // Fit-box and viewport measurement helpers keep the painted plate and the
  // Image's natural size aligned with the current scan.
  usePlateMeasures = function usePlateMeasures({
    imageReference,
    imageWrapReference,
    setFitSize,
    setNaturalSize,
    setViewportSize,
    setZoomScale,
    viewportSize,
    zoomScaleReference,
  }: PlateMeasureDependencies): PlateMeasures {
    // The fitted box is what the plate occupies in the fit view. While the
    // Popover is zoomed the image is lifted out of the flow and sized inline, so
    // Lifting that inline size for one synchronous read measures the fit again.
    // Without this, switching from one face to the other would keep the old
    // Face's fit, and with it a wrong zoom ladder and 1:1 stop. Only the image is
    // Touched, so a measurement that arrives after the reader has left the zoom
    // Cannot leave the well itself in the zoomed layout.
    const measureFitBox = function measureFitBox(
        image: LockedHTMLImageElement,
        natural: Size,
      ): void {
        const isZoomedNow = zoomScaleReference.current > 0,
          imageRect = measureBoxRect(image, isZoomedNow);

        if (!imageRect.width || !imageRect.height) {
          return;
        }
        {
          const fitted = {
              height: imageRect.height,
              width: imageRect.width,
            },
            faceFitScale = faceFitScaleFor(natural, fitted);

          // A face whose fit is larger than the retained zoom would leave the
          // Plate below its own fit. The zoom view is never smaller than the fit,
          // So clamp the retained scale up to this face's fit rather than dropping
          // The zoom: the front/back switch keeps it.
          if (
            isZoomedNow &&
            faceFitScale > 0 &&
            zoomScaleReference.current < faceFitScale - ZOOM_EPSILON
          ) {
            setZoomScale(faceFitScale);
          }

          setFitSize((current) => {
            if (sameSize(current, fitted)) {
              return current;
            }
            return fitted;
          });
        }
      },
      measureImage = function measureImage(): void {
        const image = imageReference.current;

        if (!image) {
          return;
        }

        {
          const natural = {
            height: image.naturalHeight || 0,
            width: image.naturalWidth || 0,
          };
          setNaturalSize((current) => {
            if (sameSize(current, natural)) {
              return current;
            }
            return natural;
          });
          measureFitBox(image, natural);
        }
      },
      wrapRect = function wrapRect(): DOMRect | undefined {
        const rect = imageWrapReference.current?.getBoundingClientRect();

        if (rect !== undefined && rect.width > 0 && rect.height > 0) {
          return rect;
        }
        return undefined;
      },
      syncViewportSize = function syncViewportSize(
        nextViewportSize: Size,
      ): void {
        setViewportSize((current) => {
          if (sameSize(current, nextViewportSize)) {
            return current;
          }
          return nextViewportSize;
        });
      },
      measureViewport = function measureViewport(): void {
        const imageWrapRect = wrapRect();

        if (!imageWrapRect) {
          return;
        }

        syncViewportSize({
          height: imageWrapRect.height,
          width: imageWrapRect.width,
        });
      },
      anchorInViewport = function anchorInViewport(
        event: ViewportPoint,
      ): Offset | undefined {
        const imageWrapRect = wrapRect();

        if (!imageWrapRect) {
          return undefined;
        }

        return {
          x: event.clientX - imageWrapRect.left,
          y: event.clientY - imageWrapRect.top,
        };
      },
      liveViewportSize = function liveViewportSize(): Size {
        const imageWrapRect = wrapRect();

        if (imageWrapRect) {
          return { height: imageWrapRect.height, width: imageWrapRect.width };
        }
        return viewportSize;
      };

    return {
      anchorInViewport,
      liveViewportSize,
      measureImage,
      measureViewport,
      syncViewportSize,
    };
  },
  imagePanZoomMeasureModule = {
    usePlateMeasures,
  };

export default imagePanZoomMeasureModule;
