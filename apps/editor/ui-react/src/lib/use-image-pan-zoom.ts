import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import imagePanZoomLayoutModule, {
  type ActualSizeState,
  type Offset,
  type Size,
  type ViewportPoint,
} from "./image-pan-zoom-layout";
import type { Direction } from "./keyboard";
import imagePanZoomGeometryModule from "./image-pan-zoom-geometry";
import imagePanZoomMeasureModule from "./image-pan-zoom-measure";
import imagePanZoomPanActionsModule from "./image-pan-zoom-pan-actions";
import imagePanZoomZoomActionsModule from "./image-pan-zoom-zoom-actions";
import useImagePanZoomHooksModule from "./use-image-pan-zoom-hooks";

const { createClampOffset } = imagePanZoomGeometryModule,
  { usePanActions } = imagePanZoomPanActionsModule,
  { useZoomActions } = imagePanZoomZoomActionsModule,
  { usePlateMeasures } = imagePanZoomMeasureModule,
  {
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
    shouldShowThumb,
  } = imagePanZoomLayoutModule,
  { usePlateMeasurements, useWheelZoom, useZoomResetOnNoteChange } =
    useImagePanZoomHooksModule,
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
      { clampOffset, effectiveOffsetFor } = createClampOffset({
        naturalSize,
        viewportSize,
        zoomScale,
      }),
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
      {
        anchorInViewport,
        liveViewportSize,
        measureImage,
        measureViewport,
        syncViewportSize,
      } = usePlateMeasures({
        imageReference,
        imageWrapReference,
        setFitSize,
        setNaturalSize,
        setViewportSize,
        setZoomScale,
        viewportSize,
        zoomScaleReference,
      }),
      { changeZoom, resetZoom, toggleZoom, zoomIn, zoomOut, zoomTo } =
        useZoomActions({
          anchorInViewport,
          clampOffset,
          dragReference,
          fitScale,
          fitSize,
          fullLoaded,
          hasImage,
          liveViewportSize,
          offsetReference,
          setIsDragging,
          setOffset,
          setZoomScale,
          syncViewportSize,
          zoomScale,
          zoomed,
        }),
      { onImagePointerDown, onImagePointerMove, onImagePointerUp, panStep } =
        usePanActions({
          clampOffset,
          dragReference,
          effectiveOffset,
          overflowX,
          overflowY,
          pannable,
          setIsDragging,
          setOffset,
        });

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
