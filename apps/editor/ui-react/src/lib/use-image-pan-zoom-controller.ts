"use no memo";

import { type CSSProperties, useLayoutEffect } from "react";
import imagePanZoomControllerStateModule from "./image-pan-zoom-controller-state";
import imagePanZoomLayoutModule from "./image-pan-zoom-layout";
import imagePanZoomPanActionsModule from "./image-pan-zoom-pan-actions";
import imagePanZoomZoomActionsModule from "./image-pan-zoom-zoom-actions";
import useImagePanZoomHooksModule from "./use-image-pan-zoom-hooks";

interface ImagePanZoomOptions {
  readonly displayedSrc: string | undefined;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
  readonly noteKey: number;
  readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

type ImagePanZoomState = ReturnType<
  typeof imagePanZoomControllerStateModule.useImagePanZoomState
>;
type ImagePanZoomEnvironment = ReturnType<
  typeof imagePanZoomControllerStateModule.useImagePanZoomEnvironment
>;
type ZoomActions = ReturnType<typeof useZoomActions>;
type PanActions = ReturnType<typeof usePanActions>;
type ImagePanZoomModel = ImagePanZoomState &
  ImagePanZoomOptions &
  ImagePanZoomEnvironment &
  ZoomActions &
  PanActions & {
    readonly dragRef: ImagePanZoomState["dragReference"];
    readonly imageRef: ImagePanZoomState["imageReference"];
    readonly imageWrapRef: ImagePanZoomState["imageWrapReference"];
  };

type ImagePanZoomFlagsResult = Pick<
  ImagePanZoomEnvironment,
  | "actualSize"
  | "canZoomIn"
  | "canZoomOut"
  | "pannable"
  | "showThumb"
  | "zoomed"
>;

interface ImagePanZoomPresentationResult {
  readonly imageStyle: CSSProperties | undefined;
  readonly imageWrapClassName: string;
  readonly imageWrapStyle: CSSProperties | undefined;
  readonly zoomPercent: number;
}

type ImagePanZoomHandlersResult = Pick<
  ImagePanZoomModel,
  | "measureImage"
  | "onImagePointerDown"
  | "onImagePointerMove"
  | "onImagePointerUp"
  | "panStep"
  | "resetZoom"
  | "toggleZoom"
  | "zoomIn"
  | "zoomOut"
  | "zoomTo"
> & {
  readonly imageRef: ImagePanZoomState["imageReference"];
  readonly imageWrapRef: ImagePanZoomState["imageWrapReference"];
};

type ImagePanZoomResult = ImagePanZoomFlagsResult &
  ImagePanZoomPresentationResult &
  ImagePanZoomHandlersResult;

const {
    getImageStyle,
    getImageWrapClassName,
    getImageWrapStyle,
    getZoomPercent,
  } = imagePanZoomLayoutModule,
  { usePanActions } = imagePanZoomPanActionsModule,
  { useZoomActions } = imagePanZoomZoomActionsModule,
  { useImagePanZoomEnvironment, useImagePanZoomState } =
    imagePanZoomControllerStateModule,
  { usePlateMeasurements, useWheelZoom, useZoomResetOnNoteChange } =
    useImagePanZoomHooksModule,
  useImagePanZoomZoomActions = function useImagePanZoomZoomActions(
    options: Readonly<ImagePanZoomOptions>,
    state: Readonly<ImagePanZoomState>,
    environment: Readonly<ImagePanZoomEnvironment>,
  ): ZoomActions {
    return useZoomActions({ ...state, ...options, ...environment });
  },
  useImagePanZoomPanActions = function useImagePanZoomPanActions(
    state: Readonly<ImagePanZoomState>,
    environment: Readonly<ImagePanZoomEnvironment>,
  ): PanActions {
    return usePanActions({ ...state, ...environment });
  },
  useImagePanZoomModel = function useImagePanZoomModel(
    options: Readonly<ImagePanZoomOptions>,
  ): ImagePanZoomModel {
    const state = useImagePanZoomState(),
      environment = useImagePanZoomEnvironment(options, state),
      zoomActions = useImagePanZoomZoomActions(options, state, environment),
      panActions = useImagePanZoomPanActions(state, environment);
    return {
      ...state,
      ...options,
      ...environment,
      ...zoomActions,
      ...panActions,
      dragRef: state.dragReference,
      imageRef: state.imageReference,
      imageWrapRef: state.imageWrapReference,
    };
  },
  useImagePanZoomReferenceEffects = function useImagePanZoomReferenceEffects(
    model: Readonly<ImagePanZoomModel>,
  ): void {
    useLayoutEffect(() => {
      Reflect.set(model.zoomScaleReference, "current", model.zoomScale);
    }, [model.zoomScale, model.zoomScaleReference]);
    // An axis with no overflow has nothing to pan, so it keeps the image
    // Centred. Without this a zoomed plate smaller than the well would snap to
    // The top-left corner on its first step.
    useLayoutEffect(() => {
      Reflect.set(model.offsetReference, "current", model.effectiveOffset);
    }, [model.effectiveOffset, model.offsetReference]);
  },
  useImagePanZoomRuntimeEffects = function useImagePanZoomRuntimeEffects(
    model: Readonly<ImagePanZoomModel>,
  ): void {
    useWheelZoom(model);
    // The zoom belongs to the note, not the face: a note's front and back keep
    // The chosen scale, while opening another note returns the popover to Fit.
    useZoomResetOnNoteChange(model);
    usePlateMeasurements(model);
  },
  imageStyleFor = function imageStyleFor(
    model: Readonly<ImagePanZoomModel>,
  ): CSSProperties | undefined {
    return getImageStyle(model.zoomed, model.scaledSize, model.effectiveOffset);
  },
  imageWrapClassNameFor = function imageWrapClassNameFor(
    model: Readonly<ImagePanZoomModel>,
  ): string {
    return getImageWrapClassName({
      isDragging: model.isDragging,
      pannable: model.pannable,
      showThumb: model.showThumb,
      zoomed: model.zoomed,
    });
  },
  imageWrapStyleFor = function imageWrapStyleFor(
    model: Readonly<ImagePanZoomModel>,
  ): CSSProperties | undefined {
    return getImageWrapStyle(model.hasImage, model.zoomed, model.fitSize);
  },
  zoomPercentFor = function zoomPercentFor(
    model: Readonly<ImagePanZoomModel>,
  ): number {
    return getZoomPercent(model.hasImage, model.fullLoaded, model.shownScale);
  },
  selectImagePanZoomFlags = function selectImagePanZoomFlags(
    model: Readonly<ImagePanZoomModel>,
  ): ImagePanZoomFlagsResult {
    return {
      actualSize: model.actualSize,
      canZoomIn: model.canZoomIn,
      canZoomOut: model.canZoomOut,
      pannable: model.pannable,
      showThumb: model.showThumb,
      zoomed: model.zoomed,
    };
  },
  selectImagePanZoomPresentation = function selectImagePanZoomPresentation(
    model: Readonly<ImagePanZoomModel>,
  ): ImagePanZoomPresentationResult {
    return {
      imageStyle: imageStyleFor(model),
      imageWrapClassName: imageWrapClassNameFor(model),
      imageWrapStyle: imageWrapStyleFor(model),
      zoomPercent: zoomPercentFor(model),
    };
  },
  selectImagePanZoomHandlers = function selectImagePanZoomHandlers(
    model: Readonly<ImagePanZoomModel>,
  ): ImagePanZoomHandlersResult {
    return {
      imageRef: model.imageReference,
      imageWrapRef: model.imageWrapReference,
      measureImage: model.measureImage,
      onImagePointerDown: model.onImagePointerDown,
      onImagePointerMove: model.onImagePointerMove,
      onImagePointerUp: model.onImagePointerUp,
      panStep: model.panStep,
      resetZoom: model.resetZoom,
      toggleZoom: model.toggleZoom,
      zoomIn: model.zoomIn,
      zoomOut: model.zoomOut,
      zoomTo: model.zoomTo,
    };
  },
  useImagePanZoomController = function useImagePanZoomController(
    options: Readonly<ImagePanZoomOptions>,
  ): ImagePanZoomResult {
    const model = useImagePanZoomModel(options);
    useImagePanZoomReferenceEffects(model);
    useImagePanZoomRuntimeEffects(model);
    return {
      ...selectImagePanZoomFlags(model),
      ...selectImagePanZoomHandlers(model),
      ...selectImagePanZoomPresentation(model),
    };
  },
  imagePanZoomControllerModule = {
    useImagePanZoomController,
  };

export default imagePanZoomControllerModule;
