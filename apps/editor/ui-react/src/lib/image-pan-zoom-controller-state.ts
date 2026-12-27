"use no memo";

import { type Dispatch, type SetStateAction, useRef, useState } from "react";
import imagePanZoomLayoutModule, {
  type ActualSizeState,
  type Offset,
  type Size,
} from "./image-pan-zoom-layout";
import imagePanZoomGeometryModule from "./image-pan-zoom-geometry";
import imagePanZoomMeasureModule from "./image-pan-zoom-measure";

interface ImagePanZoomOptions {
  readonly displayedSrc: string | undefined;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
  readonly noteKey: number;
  readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

interface DragState {
  readonly offset: Offset;
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
}

interface ImagePanZoomReferences {
  readonly dragReference: LockedReferenceObject<DragState | undefined>;
  readonly imageReference: LockedReferenceObject<LockedHTMLImageElement | null>;
  readonly imageWrapReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly offsetReference: LockedReferenceObject<Offset>;
  readonly zoomFrameReference: LockedReferenceObject<number | undefined>;
  readonly zoomScaleReference: LockedReferenceObject<number>;
}

interface ImagePanZoomSizeState {
  readonly fitSize: Size;
  readonly naturalSize: Size;
  readonly setFitSize: Dispatch<SetStateAction<Size>>;
  readonly setNaturalSize: Dispatch<SetStateAction<Size>>;
  readonly setViewportSize: Dispatch<SetStateAction<Size>>;
  readonly viewportSize: Size;
}

interface ImagePanZoomTransformState {
  readonly isDragging: boolean;
  readonly offset: Offset;
  readonly setIsDragging: Dispatch<SetStateAction<boolean>>;
  readonly setOffset: Dispatch<SetStateAction<Offset>>;
  readonly setZoomScale: Dispatch<SetStateAction<number>>;
  readonly zoomScale: number;
}

type ImagePanZoomState = ImagePanZoomReferences &
  ImagePanZoomSizeState &
  ImagePanZoomTransformState;

interface ImagePanZoomScaleMetrics {
  readonly fitScale: number;
  readonly maxZoomScale: number;
  readonly scaledSize: Size;
  readonly shownScale: number;
  readonly zoomed: boolean;
}

interface ImagePanZoomOverflowMetrics {
  readonly overflowX: number;
  readonly overflowY: number;
  readonly pannable: boolean;
}

type ImagePanZoomClampState = ReturnType<typeof createClampOffset> & {
  readonly effectiveOffset: Offset;
};

interface ImagePanZoomFlags {
  readonly actualSize: ActualSizeState;
  readonly canZoomIn: boolean;
  readonly canZoomOut: boolean;
  readonly showThumb: boolean;
}

type PlateMeasures = ReturnType<typeof usePlateMeasures>;

type ImagePanZoomEnvironment = ImagePanZoomScaleMetrics &
  ImagePanZoomOverflowMetrics &
  ImagePanZoomClampState &
  ImagePanZoomFlags &
  PlateMeasures;

const { createClampOffset } = imagePanZoomGeometryModule,
  { usePlateMeasures } = imagePanZoomMeasureModule,
  {
    canZoomInFrom,
    getActualSizeState,
    getFitScale,
    getMaxZoomScale,
    getOverflow,
    getScaledSize,
    getShownScale,
    isPannable,
    shouldShowThumb,
  } = imagePanZoomLayoutModule,
  useImagePanZoomReferences =
    function useImagePanZoomReferences(): ImagePanZoomReferences {
      const imageReference = useRef<HTMLImageElement | null>(null),
        imageWrapReference = useRef<HTMLDivElement | null>(null),
        dragReference = useRef<DragState | undefined>(undefined),
        offsetReference = useRef<Offset>({ x: 0, y: 0 }),
        zoomFrameReference = useRef<number | undefined>(undefined),
        zoomScaleReference = useRef(0);
      return {
        dragReference,
        imageReference,
        imageWrapReference,
        offsetReference,
        zoomFrameReference,
        zoomScaleReference,
      };
    },
  useImagePanZoomSizeState =
    function useImagePanZoomSizeState(): ImagePanZoomSizeState {
      const [fitSize, setFitSize] = useState<Size>({ height: 0, width: 0 }),
        [naturalSize, setNaturalSize] = useState<Size>({ height: 0, width: 0 }),
        [viewportSize, setViewportSize] = useState<Size>({
          height: 0,
          width: 0,
        });
      return {
        fitSize,
        naturalSize,
        setFitSize,
        setNaturalSize,
        setViewportSize,
        viewportSize,
      };
    },
  useImagePanZoomTransformState =
    function useImagePanZoomTransformState(): ImagePanZoomTransformState {
      const [isDragging, setIsDragging] = useState(false),
        [offset, setOffset] = useState<Offset>({ x: 0, y: 0 }),
        [zoomScale, setZoomScale] = useState(0);
      return {
        isDragging,
        offset,
        setIsDragging,
        setOffset,
        setZoomScale,
        zoomScale,
      };
    },
  useImagePanZoomState = function useImagePanZoomState(): ImagePanZoomState {
    const references = useImagePanZoomReferences(),
      sizeState = useImagePanZoomSizeState(),
      transformState = useImagePanZoomTransformState();
    return { ...references, ...sizeState, ...transformState };
  },
  useImagePanZoomScaleMetrics = function useImagePanZoomScaleMetrics(
    options: Readonly<ImagePanZoomOptions>,
    state: Readonly<ImagePanZoomState>,
  ): ImagePanZoomScaleMetrics {
    const zoomed = options.hasImage && state.zoomScale > 0,
      fitScale = getFitScale(state.naturalSize, state.fitSize),
      shownScale = getShownScale(zoomed, state.zoomScale, fitScale),
      scaledSize = getScaledSize(state.naturalSize, state.zoomScale);
    return {
      fitScale,
      maxZoomScale: getMaxZoomScale(fitScale),
      scaledSize,
      shownScale,
      zoomed,
    };
  },
  useImagePanZoomOverflowMetrics = function useImagePanZoomOverflowMetrics(
    state: Readonly<ImagePanZoomState>,
    metrics: Readonly<ImagePanZoomScaleMetrics>,
  ): ImagePanZoomOverflowMetrics {
    const overflowX = getOverflow(
        metrics.scaledSize.width,
        state.viewportSize.width,
      ),
      overflowY = getOverflow(
        metrics.scaledSize.height,
        state.viewportSize.height,
      );
    return {
      overflowX,
      overflowY,
      pannable: isPannable(metrics.zoomed, overflowX, overflowY),
    };
  },
  useImagePanZoomClampState = function useImagePanZoomClampState(
    state: Readonly<ImagePanZoomState>,
  ): ImagePanZoomClampState {
    const { clampOffset, effectiveOffsetFor } = createClampOffset({
      naturalSize: state.naturalSize,
      viewportSize: state.viewportSize,
      zoomScale: state.zoomScale,
    });
    return {
      clampOffset,
      effectiveOffset: effectiveOffsetFor(state.offset, state.zoomScale),
      effectiveOffsetFor,
    };
  },
  actualSizeFor = function actualSizeFor(
    options: Readonly<ImagePanZoomOptions>,
    metrics: Readonly<ImagePanZoomScaleMetrics>,
    zoomScale: number,
  ): ActualSizeState {
    return getActualSizeState({
      fitScale: metrics.fitScale,
      fullLoaded: options.fullLoaded,
      hasImage: options.hasImage,
      scale: zoomScale,
      zoomed: metrics.zoomed,
    });
  },
  canZoomInFor = function canZoomInFor(
    options: Readonly<ImagePanZoomOptions>,
    metrics: Readonly<ImagePanZoomScaleMetrics>,
    zoomScale: number,
  ): boolean {
    return canZoomInFrom({
      fitScale: metrics.fitScale,
      fullLoaded: options.fullLoaded,
      hasImage: options.hasImage,
      maxZoomScale: metrics.maxZoomScale,
      zoomScale,
      zoomed: metrics.zoomed,
    });
  },
  shouldShowThumbFor = function shouldShowThumbFor(
    options: Readonly<ImagePanZoomOptions>,
    metrics: Readonly<ImagePanZoomScaleMetrics>,
  ): boolean {
    return shouldShowThumb({
      fullLoaded: options.fullLoaded,
      hasImage: options.hasImage,
      src: options.src,
      thumb: options.thumb,
      zoomed: metrics.zoomed,
    });
  },
  useImagePanZoomFlags = function useImagePanZoomFlags(
    options: Readonly<ImagePanZoomOptions>,
    state: Readonly<ImagePanZoomState>,
    metrics: Readonly<ImagePanZoomScaleMetrics>,
  ): ImagePanZoomFlags {
    return {
      actualSize: actualSizeFor(options, metrics, state.zoomScale),
      canZoomIn: canZoomInFor(options, metrics, state.zoomScale),
      canZoomOut: options.hasImage && metrics.zoomed,
      showThumb: shouldShowThumbFor(options, metrics),
    };
  },
  useImagePanZoomMeasures = function useImagePanZoomMeasures(
    state: Readonly<ImagePanZoomState>,
  ): PlateMeasures {
    return usePlateMeasures({
      imageReference: state.imageReference,
      imageWrapReference: state.imageWrapReference,
      setFitSize: state.setFitSize,
      setNaturalSize: state.setNaturalSize,
      setViewportSize: state.setViewportSize,
      setZoomScale: state.setZoomScale,
      viewportSize: state.viewportSize,
      zoomScaleReference: state.zoomScaleReference,
    });
  },
  useImagePanZoomEnvironment = function useImagePanZoomEnvironment(
    options: Readonly<ImagePanZoomOptions>,
    state: Readonly<ImagePanZoomState>,
  ): ImagePanZoomEnvironment {
    const metrics = useImagePanZoomScaleMetrics(options, state),
      overflow = useImagePanZoomOverflowMetrics(state, metrics),
      clampState = useImagePanZoomClampState(state),
      flags = useImagePanZoomFlags(options, state, metrics),
      measures = useImagePanZoomMeasures(state);
    return { ...metrics, ...overflow, ...clampState, ...flags, ...measures };
  },
  imagePanZoomControllerStateModule = {
    useImagePanZoomEnvironment,
    useImagePanZoomState,
  };

export default imagePanZoomControllerStateModule;
