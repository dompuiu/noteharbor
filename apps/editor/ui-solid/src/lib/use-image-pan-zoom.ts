/* oxlint-disable eslint/func-name-matching, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-ternary, eslint/one-var, eslint/sort-imports, import/no-named-export, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn/consistent-function-scoping, unicorn/no-null -- Image pan/zoom measurement and gestures share one reactive controller. */
import { createEffect, createMemo, createSignal } from "solid-js";
import type { Direction } from "./keyboard";
import imagePanZoomGeometryModule from "./image-pan-zoom-geometry";
import imagePanZoomHelpersModule from "./image-pan-zoom-helpers";
import imagePanZoomLayoutModule, {
  type ActualSizeState,
  type ImageStyle,
  type Offset,
  type Size,
  type ViewportPoint,
} from "./image-pan-zoom-layout";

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
type ImagePointerEvent = LockedDOMPointerEvent & {
  readonly currentTarget: LockedHTMLImageElement;
};
interface ImagePanZoom {
  readonly actualSize: ActualSizeState;
  readonly canZoomIn: boolean;
  readonly canZoomOut: boolean;
  readonly getImageStyle: () => ImageStyle | undefined;
  readonly getImageWrapStyle: () => ImageStyle | undefined;
  readonly imageRef: LockedReferenceObject<LockedHTMLImageElement | null>;
  readonly imageWrapClassName: string;
  readonly imageWrapRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly measureImage: () => void;
  readonly onImagePointerDown: (event: ImagePointerEvent) => void;
  readonly onImagePointerMove: (event: ImagePointerEvent) => void;
  readonly onImagePointerUp: (event: ImagePointerEvent) => void;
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

const { createClampOffset } = imagePanZoomGeometryModule,
  {
    doesMarkSourceMeasured,
    faceFitScaleFor: faceFitScaleForSolid,
    lowerZoomScale,
    measureBoxRect,
    noopCleanup,
    observePlateResize,
  } = imagePanZoomHelpersModule,
  {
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
  setSizeIfChangedSolid = function setSizeIfChangedSolid(
    setSizeSolid: (update: (current: Size) => Size) => void,
    nextSizeSolid: Size,
  ): void {
    setSizeSolid((currentSolid) => {
      if (sameSize(currentSolid, nextSizeSolid)) {
        return currentSolid;
      }
      return nextSizeSolid;
    });
  },
  applyImageOffsetSolid = function applyImageOffsetSolid(
    image: LockedHTMLImageElement | null,
    offset: Offset,
  ): void {
    if (image === null) {
      return;
    }
    Reflect.set(
      image.style,
      "transform",
      `translate(${offset.x}px, ${offset.y}px)`,
    );
  },
  clearZoomStyleSolid = function clearZoomStyleSolid(
    image: LockedHTMLImageElement | null,
  ): void {
    if (image === null) {
      return;
    }
    const { style } = image;
    Reflect.set(style, "height", "");
    Reflect.set(style, "left", "");
    Reflect.set(style, "maxHeight", "");
    Reflect.set(style, "maxWidth", "");
    Reflect.set(style, "position", "");
    Reflect.set(style, "top", "");
    Reflect.set(style, "transform", "");
    Reflect.set(style, "width", "");
  },
  setZoomStyleSolid = function setZoomStyleSolid(optionsSolid: {
    readonly image: LockedHTMLImageElement;
    readonly naturalSize: Size;
    readonly nextScale: number;
    readonly offset: Offset;
  }): void {
    const { image, naturalSize, nextScale, offset } = optionsSolid;
    Object.assign(image.style, {
      height: `${naturalSize.height * nextScale}px`,
      left: "0px",
      maxHeight: "none",
      maxWidth: "none",
      position: "absolute",
      top: "0px",
      transform: `translate(${offset.x}px, ${offset.y}px)`,
      width: `${naturalSize.width * nextScale}px`,
    });
  },
  panDirectionSolid = function panDirectionSolid(
    directionSolid: Direction,
  ): Offset {
    if (directionSolid === "left") {
      return { x: 1, y: 0 };
    }
    if (directionSolid === "right") {
      return { x: -1, y: 0 };
    }
    if (directionSolid === "up") {
      return { x: 0, y: 1 };
    }
    return { x: 0, y: -1 };
  },
  useImagePanZoomSolid = function useImagePanZoomSolid(
    optionsSolid: ImagePanZoomOptions,
  ): ImagePanZoom {
    const [fitSize, setFitSize] = createSignal<Size>({ height: 0, width: 0 }),
      [naturalSize, setNaturalSize] = createSignal<Size>({
        height: 0,
        width: 0,
      }),
      [viewportSize, setViewportSize] = createSignal<Size>({
        height: 0,
        width: 0,
      }),
      [isDragging, setIsDragging] = createSignal(false),
      [offset, setOffset] = createSignal<Offset>({ x: 0, y: 0 }),
      [zoomScale, setZoomScale] = createSignal(0),
      imageReferenceSolid: LockedReferenceObject<LockedHTMLImageElement | null> =
        {
          current: null,
        },
      imageWrapReferenceSolid: LockedReferenceObject<LockedHTMLDivElement | null> =
        {
          current: null,
        },
      dragReferenceSolid: LockedReferenceObject<DragState | undefined> = {
        current: undefined,
      },
      offsetReferenceSolid: LockedReferenceObject<Offset> = {
        current: { x: 0, y: 0 },
      },
      zoomScaleReferenceSolid: LockedReferenceObject<number> = { current: 0 },
      lastMeasuredSourceReferenceSolid: LockedReferenceObject<
        string | undefined
      > = {
        current: undefined,
      },
      zoomedMemoSolid = createMemo(
        () => optionsSolid.hasImage && zoomScale() > 0,
      ),
      fitScaleMemoSolid = createMemo(() =>
        getFitScale(naturalSize(), fitSize()),
      ),
      shownScaleMemoSolid = createMemo(() =>
        getShownScale(zoomedMemoSolid(), zoomScale(), fitScaleMemoSolid()),
      ),
      scaledSizeMemoSolid = createMemo(() =>
        getScaledSize(naturalSize(), zoomScale()),
      ),
      maxZoomScaleMemoSolid = createMemo(() =>
        getMaxZoomScale(fitScaleMemoSolid()),
      ),
      overflowXMemoSolid = createMemo(() =>
        getOverflow(scaledSizeMemoSolid().width, viewportSize().width),
      ),
      overflowYMemoSolid = createMemo(() =>
        getOverflow(scaledSizeMemoSolid().height, viewportSize().height),
      ),
      pannableMemoSolid = createMemo(() =>
        isPannable(
          zoomedMemoSolid(),
          overflowXMemoSolid(),
          overflowYMemoSolid(),
        ),
      ),
      clampOffset = function clampOffset(
        nextOffsetSolid: Offset,
        scaleSolid = zoomScale(),
        size = viewportSize(),
      ): Offset {
        const { clampOffset: resolvedClamp } = createClampOffset({
          naturalSize: naturalSize(),
          viewportSize: size,
          zoomScale: scaleSolid,
        });
        return resolvedClamp(nextOffsetSolid, scaleSolid, size);
      },
      effectiveOffsetMemoSolid = createMemo((): Offset => {
        const scaleSolid = zoomScale();
        if (scaleSolid) {
          return clampOffset(offset(), scaleSolid);
        }
        return offset();
      }),
      actualSizeMemoSolid = createMemo(() =>
        getActualSizeState({
          fitScale: fitScaleMemoSolid(),
          fullLoaded: optionsSolid.fullLoaded,
          hasImage: optionsSolid.hasImage,
          scale: zoomScale(),
          zoomed: zoomedMemoSolid(),
        }),
      ),
      canZoomInMemoSolid = createMemo(() =>
        canZoomInFrom({
          fitScale: fitScaleMemoSolid(),
          fullLoaded: optionsSolid.fullLoaded,
          hasImage: optionsSolid.hasImage,
          maxZoomScale: maxZoomScaleMemoSolid(),
          zoomScale: zoomScale(),
          zoomed: zoomedMemoSolid(),
        }),
      ),
      canZoomOutMemoSolid = createMemo(
        () => optionsSolid.hasImage && zoomedMemoSolid(),
      ),
      showThumbMemoSolid = createMemo(() =>
        shouldShowThumb({
          fullLoaded: optionsSolid.fullLoaded,
          hasImage: optionsSolid.hasImage,
          src: optionsSolid.src,
          thumb: optionsSolid.thumb,
          zoomed: zoomedMemoSolid(),
        }),
      ),
      imageWrapClassNameMemoSolid = createMemo(() =>
        getImageWrapClassName({
          isDragging: isDragging(),
          pannable: pannableMemoSolid(),
          showThumb: showThumbMemoSolid(),
          zoomed: zoomedMemoSolid(),
        }),
      ),
      zoomPercentMemoSolid = createMemo(() =>
        getZoomPercent(
          optionsSolid.hasImage,
          optionsSolid.fullLoaded,
          shownScaleMemoSolid(),
        ),
      ),
      getWrapRectSolid = function getWrapRectSolid(): DOMRect | undefined {
        const rectSolid =
          imageWrapReferenceSolid.current?.getBoundingClientRect();
        if (
          rectSolid !== undefined &&
          rectSolid.width > 0 &&
          rectSolid.height > 0
        ) {
          return rectSolid;
        }
        return undefined;
      },
      liveViewportSizeSolid = function liveViewportSizeSolid(): Size {
        const rectSolid = getWrapRectSolid();
        if (rectSolid) {
          return { height: rectSolid.height, width: rectSolid.width };
        }
        return viewportSize();
      },
      anchorInViewportSolid = function anchorInViewportSolid(
        eventSolid: ViewportPoint,
      ): Offset | undefined {
        const rectSolid = getWrapRectSolid();
        if (!rectSolid) {
          return undefined;
        }
        return {
          x: eventSolid.clientX - rectSolid.left,
          y: eventSolid.clientY - rectSolid.top,
        };
      },
      syncViewportSizeSolid = function syncViewportSizeSolid(
        nextViewportSizeSolid: Size,
      ): void {
        setSizeIfChangedSolid(setViewportSize, nextViewportSizeSolid);
      },
      measureViewportSolid = function measureViewportSolid(): void {
        const rectSolid = getWrapRectSolid();
        if (!rectSolid) {
          return;
        }
        syncViewportSizeSolid({
          height: rectSolid.height,
          width: rectSolid.width,
        });
      },
      measureFitBoxSolid = function measureFitBoxSolid(
        image: LockedHTMLImageElement,
        naturalSolid: Size,
      ): void {
        const isZoomedNowSolid = zoomScaleReferenceSolid.current > 0,
          imageRectSolid = measureBoxRect(image, isZoomedNowSolid);
        if (!imageRectSolid.width || !imageRectSolid.height) {
          return;
        }
        const fittedSolid = {
            height: imageRectSolid.height,
            width: imageRectSolid.width,
          },
          faceFitScaleSolid = faceFitScaleForSolid(naturalSolid, fittedSolid);
        if (
          isZoomedNowSolid &&
          faceFitScaleSolid > 0 &&
          zoomScaleReferenceSolid.current < faceFitScaleSolid - ZOOM_EPSILON
        ) {
          setZoomScale(faceFitScaleSolid);
        }
        setSizeIfChangedSolid(setFitSize, fittedSolid);
      },
      measureImageSolid = function measureImageSolid(): void {
        const image = imageReferenceSolid.current;
        if (!image) {
          return;
        }
        const naturalSolid = {
          height: image.naturalHeight || 0,
          width: image.naturalWidth || 0,
        };
        setSizeIfChangedSolid(setNaturalSize, naturalSolid);
        measureFitBoxSolid(image, naturalSolid);
      },
      applyZoomStyleSolid = function applyZoomStyleSolid(
        nextScale: number,
        nextOffsetSolid: Offset,
      ): void {
        const image = imageReferenceSolid.current;
        if (image === null) {
          return;
        }
        if (nextScale <= 0) {
          clearZoomStyleSolid(image);
          return;
        }
        setZoomStyleSolid({
          image,
          naturalSize: naturalSize(),
          nextScale,
          offset: nextOffsetSolid,
        });
      },
      commitZoomStateNowSolid = function commitZoomStateNowSolid(
        nextScale: number,
        nextOffsetSolid: Offset,
      ): void {
        zoomScaleReferenceSolid.current = nextScale;
        offsetReferenceSolid.current = nextOffsetSolid;
        setZoomScale(nextScale);
        setOffset(nextOffsetSolid);
      },
      resetZoomSolid = function resetZoomSolid(): void {
        dragReferenceSolid.current = undefined;
        applyZoomStyleSolid(0, { x: 0, y: 0 });
        commitZoomStateNowSolid(0, { x: 0, y: 0 });
        setIsDragging(false);
      },
      getNextZoomScaleSolid = function getNextZoomScaleSolid(
        directionSolid: number,
      ): number {
        const ladderSolid = POPOVER_ZOOM_LEVELS.map(
            (levelSolid) => fitScaleMemoSolid() * levelSolid,
          ),
          currentScaleSolid = zoomedMemoSolid()
            ? zoomScale()
            : fitScaleMemoSolid();
        if (directionSolid > 0) {
          return (
            ladderSolid.find(
              (scaleSolid) => scaleSolid > currentScaleSolid + ZOOM_EPSILON,
            ) ?? currentScaleSolid
          );
        }
        return lowerZoomScale(ladderSolid, currentScaleSolid);
      },
      commitZoomSolid = function commitZoomSolid(
        nextScale: number,
        nextOffsetSolid: Offset,
        viewportSolid: Size,
      ): void {
        const clampedOffsetSolid = clampOffset(
          nextOffsetSolid,
          nextScale,
          viewportSolid,
        );
        applyZoomStyleSolid(nextScale, clampedOffsetSolid);
        commitZoomStateNowSolid(nextScale, clampedOffsetSolid);
      },
      scalePointSolid = function scalePointSolid(
        pointSolid: Offset,
        originSolid: Offset,
        scaleSolid: number,
      ): Offset {
        return {
          x: (pointSolid.x - originSolid.x) / scaleSolid,
          y: (pointSolid.y - originSolid.y) / scaleSolid,
        };
      },
      zoomFromFitSolid = function zoomFromFitSolid(
        nextScale: number,
        contextSolid: { readonly point: Offset; readonly viewport: Size },
      ): void {
        const fitOriginSolid = {
            x: (contextSolid.viewport.width - fitSize().width) / 2,
            y: (contextSolid.viewport.height - fitSize().height) / 2,
          },
          anchorPointSolid = scalePointSolid(
            contextSolid.point,
            fitOriginSolid,
            fitScaleMemoSolid(),
          );
        commitZoomSolid(
          nextScale,
          {
            x: contextSolid.viewport.width / 2 - anchorPointSolid.x * nextScale,
            y:
              contextSolid.viewport.height / 2 - anchorPointSolid.y * nextScale,
          },
          contextSolid.viewport,
        );
      },
      zoomFromZoomedSolid = function zoomFromZoomedSolid(
        nextScale: number,
        contextSolid: { readonly point: Offset; readonly viewport: Size },
      ): void {
        const naturalPointSolid = scalePointSolid(
          contextSolid.point,
          offsetReferenceSolid.current,
          zoomScale(),
        );
        commitZoomSolid(
          nextScale,
          {
            x: contextSolid.point.x - naturalPointSolid.x * nextScale,
            y: contextSolid.point.y - naturalPointSolid.y * nextScale,
          },
          contextSolid.viewport,
        );
      },
      zoomAtScaleSolid = function zoomAtScaleSolid(
        nextScale: number,
        anchorSolid?: Offset,
      ): void {
        const viewportSolid = liveViewportSizeSolid(),
          pointSolid = anchorSolid ?? {
            x: viewportSolid.width / 2,
            y: viewportSolid.height / 2,
          };
        syncViewportSizeSolid(viewportSolid);
        if (zoomedMemoSolid()) {
          zoomFromZoomedSolid(nextScale, {
            point: pointSolid,
            viewport: viewportSolid,
          });
          return;
        }
        zoomFromFitSolid(nextScale, {
          point: pointSolid,
          viewport: viewportSolid,
        });
      },
      zoomToScaleSolid = function zoomToScaleSolid(
        nextScale: number,
        anchorSolid?: Offset,
      ): void {
        if (!optionsSolid.hasImage) {
          return;
        }
        if (!nextScale || nextScale <= fitScaleMemoSolid() + ZOOM_EPSILON) {
          resetZoomSolid();
          return;
        }
        if (!optionsSolid.fullLoaded || !fitScaleMemoSolid()) {
          return;
        }
        zoomAtScaleSolid(nextScale, anchorSolid);
      },
      changeZoomBySolid = function changeZoomBySolid(
        directionSolid: number,
        anchorSolid?: Offset,
      ): void {
        zoomToScaleSolid(getNextZoomScaleSolid(directionSolid), anchorSolid);
      },
      panOffsetBySolid = function panOffsetBySolid(
        deltaXSolid: number,
        deltaYSolid: number,
      ): void {
        if (!pannableMemoSolid()) {
          return;
        }
        const baseSolid = clampOffset(offsetReferenceSolid.current),
          nextOffsetSolid = clampOffset({
            x: baseSolid.x + deltaXSolid,
            y: baseSolid.y + deltaYSolid,
          });
        offsetReferenceSolid.current = nextOffsetSolid;
        applyImageOffsetSolid(imageReferenceSolid.current, nextOffsetSolid);
        setOffset(nextOffsetSolid);
      },
      panStepSolid = function panStepSolid(directionSolid: Direction): void {
        const vectorSolid = panDirectionSolid(directionSolid);
        panOffsetBySolid(
          vectorSolid.x * overflowXMemoSolid() * PAN_OVERFLOW_FRACTION,
          vectorSolid.y * overflowYMemoSolid() * PAN_OVERFLOW_FRACTION,
        );
      },
      onImagePointerDownSolid = function onImagePointerDownSolid(
        eventSolid: ImagePointerEvent,
      ): void {
        if (!pannableMemoSolid()) {
          return;
        }
        eventSolid.preventDefault();
        eventSolid.currentTarget.setPointerCapture(eventSolid.pointerId);
        dragReferenceSolid.current = {
          offset: effectiveOffsetMemoSolid(),
          pointerId: eventSolid.pointerId,
          x: eventSolid.clientX,
          y: eventSolid.clientY,
        };
        setIsDragging(true);
      },
      onImagePointerMoveSolid = function onImagePointerMoveSolid(
        eventSolid: ImagePointerEvent,
      ): void {
        const dragSolid = dragReferenceSolid.current;
        if (dragSolid?.pointerId !== eventSolid.pointerId) {
          return;
        }
        const nextOffsetSolid = clampOffset({
          x: dragSolid.offset.x + eventSolid.clientX - dragSolid.x,
          y: dragSolid.offset.y + eventSolid.clientY - dragSolid.y,
        });
        offsetReferenceSolid.current = nextOffsetSolid;
        applyImageOffsetSolid(imageReferenceSolid.current, nextOffsetSolid);
        setOffset(nextOffsetSolid);
      },
      onImagePointerUpSolid = function onImagePointerUpSolid(
        eventSolid: ImagePointerEvent,
      ): void {
        const dragSolid = dragReferenceSolid.current;
        if (!dragSolid || dragSolid.pointerId !== eventSolid.pointerId) {
          return;
        }
        if (eventSolid.currentTarget.hasPointerCapture(eventSolid.pointerId)) {
          eventSolid.currentTarget.releasePointerCapture(eventSolid.pointerId);
        }
        dragReferenceSolid.current = undefined;
        setOffset(offsetReferenceSolid.current);
        setIsDragging(false);
      },
      toggleZoomSolid = function toggleZoomSolid(
        eventSolid: ViewportPoint,
      ): void {
        if (zoomedMemoSolid()) {
          resetZoomSolid();
          return;
        }
        changeZoomBySolid(1, anchorInViewportSolid(eventSolid));
      };

    createEffect(
      () => zoomScale(),
      (nextScale) => {
        zoomScaleReferenceSolid.current = nextScale;
      },
    );
    createEffect(
      () => effectiveOffsetMemoSolid(),
      (nextOffsetSolid) => {
        offsetReferenceSolid.current = nextOffsetSolid;
      },
    );

    createEffect(
      () => optionsSolid.displayedSrc,
      (displayedSolid) => {
        if (displayedSolid === undefined || displayedSolid === "") {
          lastMeasuredSourceReferenceSolid.current = undefined;
          return noopCleanup;
        }
        const includeImageSolid = doesMarkSourceMeasured(
          lastMeasuredSourceReferenceSolid,
          displayedSolid,
        );
        measureViewportSolid();
        if (includeImageSolid) {
          measureImageSolid();
        }
        const imageWrapSolid = imageWrapReferenceSolid.current;
        if (!imageWrapSolid) {
          return noopCleanup;
        }
        return observePlateResize({
          imageWrap: imageWrapSolid,
          measurePlate: (isIncludeImageSolid: boolean): void => {
            measureViewportSolid();
            if (isIncludeImageSolid) {
              measureImageSolid();
            }
          },
          overlayRef: optionsSolid.overlayRef,
        });
      },
    );

    createEffect(
      () => optionsSolid.displayedSrc,
      (displayedSolid) => {
        const image = imageReferenceSolid.current;
        if (!image || displayedSolid === undefined || displayedSolid === "") {
          return noopCleanup;
        }
        const onWheelSolid = function onWheelSolid(
          eventSolid: LockedDOMWheelEvent,
        ): void {
          eventSolid.preventDefault();
          if (!optionsSolid.fullLoaded) {
            return;
          }
          let directionSolid = -1;
          if (eventSolid.deltaY < 0) {
            directionSolid = 1;
          }
          changeZoomBySolid(directionSolid, anchorInViewportSolid(eventSolid));
        };
        image.addEventListener("wheel", onWheelSolid, { passive: false });
        return (): void => {
          image.removeEventListener("wheel", onWheelSolid);
        };
      },
    );

    const zoomedNoteKeyReference: LockedReferenceObject<number | undefined> = {
      current: undefined,
    };
    createEffect(
      () => optionsSolid.noteKey,
      (nextKeySolid) => {
        if (nextKeySolid === zoomedNoteKeyReference.current) {
          return;
        }
        const isInitialKey = zoomedNoteKeyReference.current === undefined;
        zoomedNoteKeyReference.current = nextKeySolid;
        if (isInitialKey) {
          return;
        }
        dragReferenceSolid.current = undefined;
        zoomScaleReferenceSolid.current = 0;
        offsetReferenceSolid.current = { x: 0, y: 0 };
        clearZoomStyleSolid(imageReferenceSolid.current);
        setZoomScale(0);
        setOffset({ x: 0, y: 0 });
        setIsDragging(false);
      },
    );

    return {
      get actualSize(): ActualSizeState {
        return actualSizeMemoSolid();
      },
      get canZoomIn(): boolean {
        return canZoomInMemoSolid();
      },
      get canZoomOut(): boolean {
        return canZoomOutMemoSolid();
      },
      getImageStyle: function getCurrentImageStyleSolid():
        | ImageStyle
        | undefined {
        return getImageStyle(
          zoomedMemoSolid(),
          scaledSizeMemoSolid(),
          effectiveOffsetMemoSolid(),
        );
      },
      getImageWrapStyle: function getCurrentImageWrapStyleSolid():
        | ImageStyle
        | undefined {
        return getImageWrapStyle(
          optionsSolid.hasImage,
          zoomedMemoSolid(),
          fitSize(),
        );
      },
      get imageRef(): LockedReferenceObject<LockedHTMLImageElement | null> {
        return imageReferenceSolid;
      },
      get imageWrapClassName(): string {
        return imageWrapClassNameMemoSolid();
      },
      get imageWrapRef(): LockedReferenceObject<LockedHTMLDivElement | null> {
        return imageWrapReferenceSolid;
      },
      measureImage: measureImageSolid,
      onImagePointerDown: onImagePointerDownSolid,
      onImagePointerMove: onImagePointerMoveSolid,
      onImagePointerUp: onImagePointerUpSolid,
      panStep: panStepSolid,
      get pannable(): boolean {
        return pannableMemoSolid();
      },
      resetZoom: resetZoomSolid,
      get showThumb(): boolean {
        return showThumbMemoSolid();
      },
      toggleZoom: toggleZoomSolid,
      zoomIn: function zoomInSolid(): void {
        changeZoomBySolid(1);
      },
      zoomOut: function zoomOutSolid(): void {
        changeZoomBySolid(-1);
      },
      get zoomPercent(): number {
        return zoomPercentMemoSolid();
      },
      zoomTo: zoomToScaleSolid,
      get zoomed(): boolean {
        return zoomedMemoSolid();
      },
    };
  };

export type { ImagePanZoom };
export default useImagePanZoomSolid;
