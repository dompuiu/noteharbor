import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from "react";
import type { Direction } from "./keyboard";
import {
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
} from "./imagePanZoomLayout";
import type {
  ActualSizeState,
  Offset,
  Size,
  ViewportPoint,
} from "./imagePanZoomLayout";

export interface ImagePanZoom {
  actualSize: ActualSizeState;
  canZoomIn: boolean;
  canZoomOut: boolean;
  imageRef: RefObject<HTMLImageElement | null>;
  imageStyle: CSSProperties | undefined;
  imageWrapClassName: string;
  imageWrapRef: RefObject<HTMLDivElement | null>;
  imageWrapStyle: CSSProperties | undefined;
  measureImage: () => void;
  onImagePointerDown: (event: ReactPointerEvent<HTMLImageElement>) => void;
  onImagePointerMove: (event: ReactPointerEvent<HTMLImageElement>) => void;
  onImagePointerUp: (event: ReactPointerEvent<HTMLImageElement>) => void;
  panStep: (direction: Direction) => void;
  pannable: boolean;
  resetZoom: () => void;
  showThumb: boolean;
  toggleZoom: (event: ViewportPoint) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomPercent: number;
  zoomTo: (nextScale: number, anchor?: Offset | null) => void;
  zoomed: boolean;
}

interface Options {
  displayedSrc: string | null;
  fullLoaded: boolean;
  hasImage: boolean;
  noteKey: number;
  overlayRef: RefObject<HTMLElement | null>;
  src: string | null;
  thumb: string | null;
}

export function useImagePanZoom({
  displayedSrc,
  fullLoaded,
  hasImage,
  noteKey,
  overlayRef,
  src,
  thumb,
}: Options): ImagePanZoom {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const imageWrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    offset: Offset;
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);
  const zoomAnchorRef = useRef<Offset | null>(null);
  const offsetRef = useRef<Offset>({ x: 0, y: 0 });
  const zoomScaleRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [fitSize, setFitSize] = useState<Size>({ width: 0, height: 0 });
  const [naturalSize, setNaturalSize] = useState<Size>({ width: 0, height: 0 });
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [viewportSize, setViewportSize] = useState<Size>({
    width: 0,
    height: 0,
  });
  const [zoomScale, setZoomScale] = useState(0);

  // Panning updates the offset on every pointer move; the key handler reads
  // it through a ref so its window listener is not torn down and re-added for
  // each of those renders. The zoom scale is mirrored because a measurement
  // queued by the previous render can arrive after the reader has left the
  // zoom: it must read the scale in hand, not the one it was scheduled with.
  useLayoutEffect(() => {
    offsetRef.current = offset;
  }, [offset]);

  useLayoutEffect(() => {
    zoomScaleRef.current = zoomScale;
  }, [zoomScale]);

  const zoomed = hasImage && zoomScale > 0;
  const fitScale = getFitScale(naturalSize, fitSize);
  const shownScale = getShownScale(zoomed, zoomScale, fitScale);
  const scaledSize = getScaledSize(naturalSize, zoomScale);
  const overflowX = getOverflow(scaledSize.width, viewportSize.width);
  const overflowY = getOverflow(scaledSize.height, viewportSize.height);
  const pannable = isPannable(zoomed, overflowX, overflowY);
  const maxZoomScale = getMaxZoomScale(fitScale);
  // A broken scan still shows the instrument, but every control in it is
  // inert: there are no pixels to step through.
  const canZoomIn = canZoomInFrom({
    fitScale,
    fullLoaded,
    hasImage,
    maxZoomScale,
    zoomScale,
    zoomed,
  });
  const canZoomOut = hasImage && zoomed;
  const showThumb = shouldShowThumb({
    fullLoaded,
    hasImage,
    src,
    thumb,
    zoomed,
  });
  const actualSize = getActualSizeState({
    fitScale,
    fullLoaded,
    hasImage,
    scale: zoomScale,
    zoomed,
  });

  // An axis with no overflow has nothing to pan, so it keeps the image
  // centred. Without this a zoomed plate smaller than the well would snap to
  // the top-left corner on its first step.
  function clampOffset(
    nextOffset: Offset,
    scale = zoomScale,
    size = viewportSize,
  ): Offset {
    const scaledWidth = naturalSize.width * scale;
    const scaledHeight = naturalSize.height * scale;
    const minX = Math.min(0, size.width - scaledWidth);
    const minY = Math.min(0, size.height - scaledHeight);

    return {
      x:
        scaledWidth <= size.width
          ? (size.width - scaledWidth) / 2
          : Math.min(0, Math.max(minX, nextOffset.x)),
      y:
        scaledHeight <= size.height
          ? (size.height - scaledHeight) / 2
          : Math.min(0, Math.max(minY, nextOffset.y)),
    };
  }

  // The fitted box is what the plate occupies in the fit view. While the
  // popover is zoomed the image is lifted out of the flow and sized inline, so
  // lifting that inline size for one synchronous read measures the fit again.
  // Without this, switching from one face to the other would keep the old
  // face's fit, and with it a wrong zoom ladder and 1:1 stop. Only the image is
  // touched, so a measurement that arrives after the reader has left the zoom
  // cannot leave the well itself in the zoomed layout.
  function measureFitBox(image: HTMLImageElement, natural: Size): void {
    const zoomedNow = zoomScaleRef.current > 0;
    const inlineStyle = image.getAttribute("style") || "";

    let imageRect;

    if (zoomedNow) {
      image.removeAttribute("style");

      try {
        imageRect = image.getBoundingClientRect();
      } finally {
        image.setAttribute("style", inlineStyle);
      }
    } else {
      imageRect = image.getBoundingClientRect();
    }

    if (imageRect.width && imageRect.height) {
      const fitted = {
        width: imageRect.width,
        height: imageRect.height,
      };

      // A face whose fit is larger than the retained zoom would leave the
      // plate below its own fit. The zoom view is never smaller than the fit,
      // so clamp the retained scale up to this face's fit rather than dropping
      // the zoom: the front/back switch keeps it.
      const faceFitScale = natural.width > 0 ? fitted.width / natural.width : 0;

      if (
        zoomedNow &&
        faceFitScale > 0 &&
        zoomScaleRef.current < faceFitScale - ZOOM_EPSILON
      ) {
        setZoomScale(faceFitScale);
      }

      setFitSize((current) => (sameSize(current, fitted) ? current : fitted));
    }
  }

  function measureImage(): void {
    const image = imageRef.current;

    if (!image) {
      return;
    }

    const natural = {
      width: image.naturalWidth || 0,
      height: image.naturalHeight || 0,
    };
    setNaturalSize((current) =>
      sameSize(current, natural) ? current : natural,
    );
    measureFitBox(image, natural);
  }

  function wrapRect(): DOMRect | null {
    const rect = imageWrapRef.current?.getBoundingClientRect();

    return rect?.width && rect.height ? rect : null;
  }

  function measureViewport(): void {
    const imageWrapRect = wrapRect();

    if (!imageWrapRect) {
      return;
    }

    const nextViewportSize = {
      width: imageWrapRect.width,
      height: imageWrapRect.height,
    };
    const zoomAnchor = zoomAnchorRef.current;

    setViewportSize((current) =>
      sameSize(current, nextViewportSize) ? current : nextViewportSize,
    );

    if (zoomAnchor) {
      zoomAnchorRef.current = null;
      setOffset(
        clampOffset(
          {
            x: nextViewportSize.width / 2 - zoomAnchor.x * zoomScale,
            y: nextViewportSize.height / 2 - zoomAnchor.y * zoomScale,
          },
          zoomScale,
          nextViewportSize,
        ),
      );
    }
  }

  function anchorInViewport(e: ViewportPoint): Offset | null {
    const imageWrapRect = wrapRect();

    if (!imageWrapRect) {
      return null;
    }

    return {
      x: e.clientX - imageWrapRect.left,
      y: e.clientY - imageWrapRect.top,
    };
  }

  function liveViewportSize(): Size {
    const imageWrapRect = wrapRect();

    return imageWrapRect
      ? { width: imageWrapRect.width, height: imageWrapRect.height }
      : viewportSize;
  }

  function resetZoom(): void {
    zoomAnchorRef.current = null;
    setZoomScale(0);
    setOffset({ x: 0, y: 0 });
    setIsDragging(false);
    dragRef.current = null;
  }

  function getNextZoomScale(direction: number): number {
    const ladder = POPOVER_ZOOM_LEVELS.map((level) => fitScale * level);
    const currentScale = zoomed ? zoomScale : fitScale;

    if (direction > 0) {
      return (
        ladder.find((scale) => scale > currentScale + ZOOM_EPSILON) ??
        currentScale
      );
    }

    const lowerScale = [...ladder]
      .reverse()
      .find((scale) => scale < currentScale - ZOOM_EPSILON);

    return lowerScale ?? 0;
  }

  function zoomTo(nextScale: number, anchor: Offset | null = null): void {
    if (!hasImage) {
      return;
    }

    if (!nextScale || nextScale <= fitScale + ZOOM_EPSILON) {
      resetZoom();
      return;
    }

    // A step up needs this scan's measured fit; a step back only needs the
    // zoom already held, so it still works while the next scan loads.
    if (!fullLoaded || !fitScale) {
      return;
    }

    const viewport = liveViewportSize();
    const point = anchor ?? {
      x: viewport.width / 2,
      y: viewport.height / 2,
    };

    if (!zoomed) {
      // The zoomed plate has its own viewport, so remember the anchor in image
      // pixels and centre it after the layout settles, rather than pinning it
      // to the top-left corner.
      const fitOrigin = {
        x: (viewport.width - fitSize.width) / 2,
        y: (viewport.height - fitSize.height) / 2,
      };

      zoomAnchorRef.current = {
        x: (point.x - fitOrigin.x) / fitScale,
        y: (point.y - fitOrigin.y) / fitScale,
      };
      setZoomScale(nextScale);
      return;
    }

    const currentOffset = offsetRef.current;
    const naturalPoint = {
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
  }

  function changeZoom(direction: number, anchor: Offset | null = null): void {
    zoomTo(getNextZoomScale(direction), anchor);
  }

  function zoomIn(): void {
    changeZoom(1);
  }

  function zoomOut(): void {
    changeZoom(-1);
  }

  function toggleZoom(e: ViewportPoint): void {
    if (zoomed) {
      resetZoom();
      return;
    }

    changeZoom(1, anchorInViewport(e));
  }

  function panBy(deltaX: number, deltaY: number): void {
    if (!pannable) {
      return;
    }

    setOffset((currentOffset) =>
      clampOffset({
        x: currentOffset.x + deltaX,
        y: currentOffset.y + deltaY,
      }),
    );
  }

  // A modified arrow moves the plate by a fraction of the overflow on that
  // axis, so the step gets shorter near an edge.
  function panStep(direction: Direction): void {
    if (direction === "left") {
      panBy(overflowX * 0.05, 0);
    } else if (direction === "right") {
      panBy(-overflowX * 0.05, 0);
    } else if (direction === "up") {
      panBy(0, overflowY * 0.05);
    } else {
      panBy(0, -overflowY * 0.05);
    }
  }

  function onImagePointerDown(e: ReactPointerEvent<HTMLImageElement>): void {
    if (!pannable) {
      return;
    }

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      offset,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
    };
    setIsDragging(true);
  }

  function onImagePointerMove(e: ReactPointerEvent<HTMLImageElement>): void {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== e.pointerId) {
      return;
    }

    setOffset(
      clampOffset({
        x: drag.offset.x + e.clientX - drag.x,
        y: drag.offset.y + e.clientY - drag.y,
      }),
    );
  }

  function onImagePointerUp(e: ReactPointerEvent<HTMLImageElement>): void {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== e.pointerId) {
      return;
    }

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
  }

  // A wheel over the plate zooms at the pointer. The overlay is a fixed room,
  // so scrolling it would only walk the page behind: the wheel belongs to the
  // image, and the native non-passive listener is what cancels the default.
  function onImageWheel(e: WheelEvent): void {
    e.preventDefault();

    if (!fullLoaded) {
      return;
    }

    changeZoom(e.deltaY < 0 ? 1 : -1, anchorInViewport(e));
  }

  // React delegates `wheel` through a passive root listener, where
  // `preventDefault()` is a no-op (and warns). The image owns a native,
  // non-passive listener instead so zooming does not also scroll the overlay.
  // The listener is attached once per painted image and reads the handler
  // through a ref, so it is never torn down and re-added while zooming.
  const onImageWheelRef = useRef(onImageWheel);
  useLayoutEffect(() => {
    onImageWheelRef.current = onImageWheel;
    // The latest handler is mirrored into the ref every render on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onImageWheel]);

  useEffect(() => {
    const image = imageRef.current;

    if (!image) {
      return undefined;
    }

    function handleWheel(e: WheelEvent): void {
      onImageWheelRef.current(e);
    }

    image.addEventListener("wheel", handleWheel, { passive: false });

    return () => image.removeEventListener("wheel", handleWheel);
  }, [displayedSrc]);

  // The zoom belongs to the note, not the face: a note's front and back keep
  // the chosen scale, while opening another note returns the popover to Fit.
  // A layout effect, not a passive one: the displayed image swaps before paint,
  // so a cross-note page must not paint the old note's scale first.
  useLayoutEffect(() => {
    resetZoom();
  }, [noteKey]);

  // Measuring is only needed for zoom and the level readout, so let the new
  // plate paint first. A layout effect here forced a rect read and a second
  // synchronous render before every page could appear. The overlay is watched
  // beside the well: zooming pins the well's height, so a window that only
  // loses height would otherwise leave the fit stale and the panel too tall.
  useEffect(() => {
    if (!displayedSrc) {
      return undefined;
    }

    const imageWrap = imageWrapRef.current;

    if (!imageWrap) {
      return undefined;
    }

    function measure() {
      measureViewport();
      measureImage();
    }

    measure();

    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(imageWrap);

    const overlay = overlayRef.current;

    if (overlay) {
      resizeObserver.observe(overlay);
    }

    return () => resizeObserver.disconnect();
    // The measured node and the measure helper are stable for one plate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayedSrc]);

  // A zoom step moves the plate inside the well without moving its edges, so
  // only the viewport is re-read: the fit does not need another measurement and
  // the plate is not pushed through a synchronous layout on every notch.
  useEffect(() => {
    if (!displayedSrc) {
      return;
    }

    measureViewport();
    // Only the viewport is re-read; the helper reads the current plate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayedSrc, zoomScale]);

  useEffect(() => {
    if (!zoomScale) {
      return;
    }

    setOffset((currentOffset) => clampOffset(currentOffset));
    // The clamp reads the current viewport on every scale or overflow change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overflowX, overflowY, zoomScale]);

  const imageWrapClassName = getImageWrapClassName({
    isDragging,
    pannable,
    showThumb,
    zoomed,
  });
  const imageWrapStyle = getImageWrapStyle(zoomed, fitSize);
  const imageStyle = getImageStyle(zoomed, scaledSize, offset);
  const zoomPercent = getZoomPercent(hasImage, fullLoaded, shownScale);

  return {
    actualSize,
    canZoomIn,
    canZoomOut,
    imageRef,
    imageStyle,
    imageWrapClassName,
    imageWrapRef,
    imageWrapStyle,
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
    zoomPercent,
    zoomTo,
    zoomed,
  };
}
