import {
  type CSSProperties,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import imagePanZoomLayoutModule, {
  type ActualSizeState,
  type Offset,
  type Size,
  type ViewportPoint,
} from "./image-pan-zoom-layout";
import type { Direction } from "./keyboard";
import domTypeGuards from "./dom-guards";

const {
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
    sameSize,
    shouldShowThumb,
  } = imagePanZoomLayoutModule,
  PAN_OVERFLOW_FRACTION = 0.05,
  noopCleanup = function noopCleanup(): void {},
  measureBoxRect = function measureBoxRect(
    image: LockedHTMLImageElement,
    isZoomedNow: boolean,
  ): DOMRect {
    if (!isZoomedNow) {
      return image.getBoundingClientRect();
    }
    const inlineStyle = image.getAttribute("style") ?? "";
    image.removeAttribute("style");
    try {
      return image.getBoundingClientRect();
    } finally {
      image.setAttribute("style", inlineStyle);
    }
  },
  faceFitScaleFor = function faceFitScaleFor(
    natural: Size,
    fitted: Size,
  ): number {
    if (natural.width > 0) {
      return fitted.width / natural.width;
    }
    return 0;
  },
  observePlateResize = function observePlateResize({
    imageWrap,
    measurePlate,
    overlayRef,
  }: {
    readonly imageWrap: LockedHTMLDivElement;
    readonly measurePlate: (isIncludeImage: boolean) => void;
    readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  }): () => void {
    if (typeof ResizeObserver === "undefined") {
      return noopCleanup;
    }
    const overlay = overlayRef.current,
      resizeObserver = new ResizeObserver(() => {
        measurePlate(true);
      });
    resizeObserver.observe(domTypeGuards.requireElement(imageWrap));
    if (overlay) {
      resizeObserver.observe(domTypeGuards.requireElement(overlay));
    }
    return () => {
      resizeObserver.disconnect();
    };
  },
  doesMarkSourceMeasured = function doesMarkSourceMeasured(
    lastMeasuredSourceReference: { readonly current: string | undefined },
    displayedSource: string,
  ): boolean {
    const isIncludeImage =
      lastMeasuredSourceReference.current !== displayedSource;
    Reflect.set(lastMeasuredSourceReference, "current", displayedSource);
    return isIncludeImage;
  },
  useWheelZoom = function useWheelZoom({
    anchorInViewport,
    changeZoom,
    displayedSrc,
    fullLoaded,
    imageRef,
  }: {
    readonly anchorInViewport: (event: ViewportPoint) => Offset | undefined;
    readonly changeZoom: (direction: number, anchor?: Offset) => void;
    readonly displayedSrc: string | undefined;
    readonly fullLoaded: boolean;
    readonly imageRef: { readonly current: LockedHTMLImageElement | null };
  }): void {
    const onImageWheel = useEffectEvent((event: LockedDOMWheelEvent) => {
      event.preventDefault();

      if (!fullLoaded) {
        return;
      }

      let value = -1;
      if (event.deltaY < 0) {
        value = 1;
      }
      changeZoom(value, anchorInViewport(event));
    });

    // React delegates `wheel` through a passive root listener, where
    // `preventDefault()` is a no-op (and warns). The image owns a native,
    // Non-passive listener instead so zooming does not also scroll the overlay.
    // The listener is attached once per painted image and reads the latest
    // Handler, so it is never torn down and re-added while zooming.
    useEffect(() => {
      const image = imageRef.current;

      if (image) {
        image.addEventListener("wheel", onImageWheel, { passive: false });
      }

      return (): void => {
        image?.removeEventListener("wheel", onImageWheel);
      };
    }, [displayedSrc, imageRef]);
  },
  useZoomResetOnNoteChange = function useZoomResetOnNoteChange({
    dragRef,
    noteKey,
    setIsDragging,
    setOffset,
    setZoomScale,
  }: {
    readonly dragRef: { readonly current: unknown };
    readonly noteKey: number;
    readonly setIsDragging: (isValue: boolean) => void;
    readonly setOffset: (value: Offset) => void;
    readonly setZoomScale: (value: number) => void;
  }): void {
    const [zoomedNoteKey, setZoomedNoteKey] = useState(noteKey);
    if (zoomedNoteKey !== noteKey) {
      setZoomedNoteKey(noteKey);
      setZoomScale(0);
      setOffset({ x: 0, y: 0 });
      setIsDragging(false);
    }
    useLayoutEffect(() => {
      Reflect.set(dragRef, "current", undefined);
    }, [dragRef, noteKey]);
  },
  usePlateMeasurements = function usePlateMeasurements({
    displayedSrc,
    imageWrapRef,
    measureImage,
    measureViewport,
    overlayRef,
  }: {
    readonly displayedSrc: string | undefined;
    readonly imageWrapRef: { readonly current: LockedHTMLDivElement | null };
    readonly measureImage: () => void;
    readonly measureViewport: () => void;
    readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  }): void {
    const lastMeasuredSourceReference = useRef<string | undefined>(undefined),
      measurePlate = useEffectEvent((isIncludeImage: boolean) => {
        measureViewport();
        if (isIncludeImage) {
          measureImage();
        }
      });

    // Measuring is only needed for zoom and the level readout, so let the new
    // Plate paint first. A layout effect here forced a rect read and a second
    // Synchronous render before every page could appear. The overlay is watched
    // Beside the well: zooming pins the well's height, and the observer catches
    // Any size change after a face switch or a window resize.
    useEffect(() => {
      if (displayedSrc === undefined || displayedSrc === "") {
        lastMeasuredSourceReference.current = undefined;
        return noopCleanup;
      }

      const imageWrap = imageWrapRef.current;

      if (!imageWrap) {
        return noopCleanup;
      }

      {
        const isIncludeImage = doesMarkSourceMeasured(
          lastMeasuredSourceReference,
          displayedSrc,
        );
        measurePlate(isIncludeImage);
        return observePlateResize({ imageWrap, measurePlate, overlayRef });
      }
    }, [displayedSrc, imageWrapRef, overlayRef]);
  },
  lowerZoomScale = function lowerZoomScale(
    ladder: readonly number[],
    currentScale: number,
  ): number {
    const lowerScales = [...ladder];
    lowerScales.reverse();
    return (
      lowerScales.find((scale) => scale < currentScale - ZOOM_EPSILON) ?? 0
    );
  },
  useImagePanZoom = function useImagePanZoom({
    displayedSrc,
    fullLoaded,
    hasImage,
    noteKey,
    overlayRef,
    src,
    thumb,
  }: Options): ImagePanZoom {
    // Panning updates the offset on every pointer move; the key handler reads
    // It through a ref so its window listener is not torn down and re-added for
    // Each of those renders. The zoom scale is mirrored because a measurement
    // Queued by the previous render can arrive after the reader has left the
    // Zoom: it must read the scale in hand, not the one it was scheduled with.
    const imageReference = useRef<HTMLImageElement | null>(null),
      imageWrapReference = useRef<HTMLDivElement | null>(null),
      dragReference = useRef<
        | {
            offset: Offset;
            pointerId: number;
            x: number;
            y: number;
          }
        | undefined
      >(undefined),
      offsetReference = useRef<Offset>({ x: 0, y: 0 }),
      zoomScaleReference = useRef(0),
      [isDragging, setIsDragging] = useState(false),
      [fitSize, setFitSize] = useState<Size>({ height: 0, width: 0 }),
      [naturalSize, setNaturalSize] = useState<Size>({ height: 0, width: 0 }),
      [offset, setOffset] = useState<Offset>({ x: 0, y: 0 }),
      [viewportSize, setViewportSize] = useState<Size>({
        height: 0,
        width: 0,
      }),
      [zoomScale, setZoomScale] = useState(0),
      clampOffset = function clampOffset(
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
      },
      zoomed = hasImage && zoomScale > 0,
      fitScale = getFitScale(naturalSize, fitSize),
      shownScale = getShownScale(zoomed, zoomScale, fitScale),
      scaledSize = getScaledSize(naturalSize, zoomScale),
      overflowX = getOverflow(scaledSize.width, viewportSize.width),
      overflowY = getOverflow(scaledSize.height, viewportSize.height),
      pannable = isPannable(zoomed, overflowX, overflowY),
      effectiveOffset = effectiveOffsetFor(offset, zoomScale),
      maxZoomScale = getMaxZoomScale(fitScale),
      // A broken scan still shows the instrument, but every control in it is
      // Inert: there are no pixels to step through.
      canZoomIn = canZoomInFrom({
        fitScale,
        fullLoaded,
        hasImage,
        maxZoomScale,
        zoomScale,
        zoomed,
      }),
      canZoomOut = hasImage && zoomed,
      showThumb = shouldShowThumb({
        fullLoaded,
        hasImage,
        src,
        thumb,
        zoomed,
      }),
      actualSize = getActualSizeState({
        fitScale,
        fullLoaded,
        hasImage,
        scale: zoomScale,
        zoomed,
      }),
      // The fitted box is what the plate occupies in the fit view. While the
      // Popover is zoomed the image is lifted out of the flow and sized inline, so
      // Lifting that inline size for one synchronous read measures the fit again.
      // Without this, switching from one face to the other would keep the old
      // Face's fit, and with it a wrong zoom ladder and 1:1 stop. Only the image is
      // Touched, so a measurement that arrives after the reader has left the zoom
      // Cannot leave the well itself in the zoomed layout.
      measureFitBox = function measureFitBox(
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
      },
      resetZoom = function resetZoom(): void {
        setZoomScale(0);
        setOffset({ x: 0, y: 0 });
        setIsDragging(false);
        dragReference.current = undefined;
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
      },
      panBy = function panBy(deltaX: number, deltaY: number): void {
        if (!pannable) {
          return;
        }

        setOffset((currentOffset) => {
          const base = clampOffset(currentOffset);
          return clampOffset({
            x: base.x + deltaX,
            y: base.y + deltaY,
          });
        });
      },
      // A modified arrow moves the plate by a fraction of the overflow on that
      // Axis, so the step gets shorter near an edge.
      panStep = function panStep(direction: Direction): void {
        switch (direction) {
          case "left": {
            panBy(overflowX * PAN_OVERFLOW_FRACTION, 0);

            break;
          }
          case "right": {
            panBy(-overflowX * PAN_OVERFLOW_FRACTION, 0);

            break;
          }
          case "up": {
            panBy(0, overflowY * PAN_OVERFLOW_FRACTION);

            break;
          }
          default: {
            panBy(0, -overflowY * PAN_OVERFLOW_FRACTION);
          }
        }
      },
      onImagePointerDown = function onImagePointerDown(
        event: LockedReactPointerEvent<LockedHTMLImageElement>,
      ): void {
        if (!pannable) {
          return;
        }

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragReference.current = {
          offset: effectiveOffset,
          pointerId: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        };
        setIsDragging(true);
      },
      onImagePointerMove = function onImagePointerMove(
        event: LockedReactPointerEvent<LockedHTMLImageElement>,
      ): void {
        const drag = dragReference.current;

        if (!drag || drag.pointerId !== event.pointerId) {
          return;
        }

        setOffset(
          clampOffset({
            x: drag.offset.x + event.clientX - drag.x,
            y: drag.offset.y + event.clientY - drag.y,
          }),
        );
      },
      onImagePointerUp = function onImagePointerUp(
        event: LockedReactPointerEvent<LockedHTMLImageElement>,
      ): void {
        const drag = dragReference.current;

        if (!drag || drag.pointerId !== event.pointerId) {
          return;
        }

        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        dragReference.current = undefined;
        setIsDragging(false);
      };

    useLayoutEffect(() => {
      zoomScaleReference.current = zoomScale;
    }, [zoomScale]);

    // An axis with no overflow has nothing to pan, so it keeps the image
    // Centred. Without this a zoomed plate smaller than the well would snap to
    // The top-left corner on its first step.
    useLayoutEffect(() => {
      offsetReference.current = effectiveOffset;
    }, [effectiveOffset]);

    useWheelZoom({
      anchorInViewport,
      changeZoom,
      displayedSrc,
      fullLoaded,
      imageRef: imageReference,
    });
    // The zoom belongs to the note, not the face: a note's front and back keep
    // The chosen scale, while opening another note returns the popover to Fit.
    useZoomResetOnNoteChange({
      dragRef: dragReference,
      noteKey,
      setIsDragging,
      setOffset,
      setZoomScale,
    });
    usePlateMeasurements({
      displayedSrc,
      imageWrapRef: imageWrapReference,
      measureImage,
      measureViewport,
      overlayRef,
    });

    return {
      actualSize,
      canZoomIn,
      canZoomOut,
      imageRef: imageReference,
      imageStyle: getImageStyle(zoomed, scaledSize, effectiveOffset),
      imageWrapClassName: getImageWrapClassName({
        isDragging,
        pannable,
        showThumb,
        zoomed,
      }),
      imageWrapRef: imageWrapReference,
      imageWrapStyle: getImageWrapStyle(zoomed, fitSize),
      measureImage,
      onImagePointerDown,
      onImagePointerMove,
      onImagePointerUp,
      panStep,
      pannable,
      resetZoom,
      showThumb,
      toggleZoom,
      zoomIn,
      zoomOut,
      zoomPercent: getZoomPercent(hasImage, fullLoaded, shownScale),
      zoomTo,
      zoomed,
    };
  };

interface ImagePanZoom {
  readonly actualSize: ActualSizeState;
  readonly canZoomIn: boolean;
  readonly canZoomOut: boolean;
  readonly imageRef: LockedReferenceObject<LockedHTMLImageElement | null>;
  readonly imageStyle: CSSProperties | undefined;
  readonly imageWrapClassName: string;
  readonly imageWrapRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly imageWrapStyle: CSSProperties | undefined;
  readonly measureImage: () => void;
  readonly onImagePointerDown: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly onImagePointerMove: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly onImagePointerUp: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly panStep: (direction: Direction) => void;
  readonly pannable: boolean;
  readonly resetZoom: () => void;
  readonly showThumb: boolean;
  readonly toggleZoom: (event: ViewportPoint) => void;
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly zoomPercent: number;
  readonly zoomTo: (nextScale: number, anchor?: Offset) => void;
  readonly zoomed: boolean;
}

interface Options {
  readonly displayedSrc: string | undefined;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
  readonly noteKey: number;
  readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ImagePanZoom };

export default useImagePanZoom;
