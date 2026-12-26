"use no memo";

import { type CSSProperties, useId, useLayoutEffect, useRef } from "react";
import imagePopoverChromeModule from "./image-popover-chrome";
import useImagePanZoom from "../lib/use-image-pan-zoom";
import useImagePopoverKeys from "../lib/use-image-popover-keys";
import usePopoverImage from "../lib/use-popover-image";

interface ImagePopoverModelProperties {
  readonly alt: string;
  readonly availableSides?: readonly string[];
  readonly canGoNext: boolean;
  readonly canGoPrevious: boolean;
  readonly collectionName?: string;
  readonly counterPosition: number;
  readonly counterTotal: number;
  readonly noteKey: number;
  readonly noteLabel: string;
  readonly onClose: () => void;
  readonly onEdit?: () => void;
  readonly onJump: (position: number) => void;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly onPreviewEnd?: () => boolean | undefined;
  readonly onPreviewStart?: () => boolean | undefined;
  readonly onSelectSide?: (kind: string) => void;
  readonly placeholderText?: string;
  readonly side?: string;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

interface ImagePopoverStrings {
  readonly announcement: string;
  readonly collection: string;
}

type ImagePopoverPanZoomModel = Omit<
  ReturnType<typeof useImagePanZoom>,
  "imageStyle" | "imageWrapStyle"
> & {
  readonly getImageStyle: () => CSSProperties | undefined;
  readonly getImageWrapStyle: () => CSSProperties | undefined;
};

interface ImagePopoverPanZoomState {
  readonly overlayReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly panZoom: ImagePopoverPanZoomModel;
}

type ImageKeyBaseOptions = Pick<
  Parameters<typeof useImagePopoverKeys>[0],
  | "keyHeldRef"
  | "onClose"
  | "onNext"
  | "onPan"
  | "onPreviewEnd"
  | "onPreviewStart"
  | "onPrevious"
>;
type ImageKeyViewOptions = Pick<
  Parameters<typeof useImagePopoverKeys>[0],
  | "onResetZoom"
  | "onZoomIn"
  | "onZoomOut"
  | "overlayRef"
  | "pageWithKey"
  | "pannable"
  | "zoomed"
>;

interface ImagePopoverModel
  extends ImagePopoverPanZoomState, ImagePopoverStrings {
  readonly escapeHintId: string;
  readonly image: ReturnType<typeof usePopoverImage>;
  readonly statusId: string;
  readonly titleId: string;
}

const { POPOVER_SIDES } = imagePopoverChromeModule,
  popoverAvailability = function popoverAvailability(image: {
    readonly hasSource: boolean;
    readonly imageFailed: boolean;
  }): string | undefined {
    if (image.imageFailed) {
      return "image unavailable";
    }
    if (image.hasSource) {
      return undefined;
    }
    return "no image";
  },
  popoverPositionAnnouncement = function popoverPositionAnnouncement(
    counterPosition: number,
    counterTotal: number,
  ): string | undefined {
    if (counterPosition !== 0 && counterTotal !== 0) {
      return `image ${counterPosition} of ${counterTotal}`;
    }
    return undefined;
  },
  popoverSideLabel = function popoverSideLabel(
    side: string | undefined,
  ): string | undefined {
    return (
      POPOVER_SIDES.find(
        (option: { readonly kind: string }) => option.kind === side,
      )?.label ?? undefined
    );
  },
  popoverAnnouncement = function popoverAnnouncement({
    availability,
    collection,
    noteLabel,
    positionText,
    sideLabel,
  }: {
    readonly availability: string | undefined;
    readonly collection: string;
    readonly noteLabel: string;
    readonly positionText: string | undefined;
    readonly sideLabel: string | undefined;
  }): string {
    return [noteLabel, collection, sideLabel, positionText, availability]
      .filter(Boolean)
      .join(", ");
  },
  useImagePopoverIds = function useImagePopoverIds(): {
    readonly escapeHintId: string;
    readonly statusId: string;
    readonly titleId: string;
  } {
    const titleId = useId(),
      statusId = useId(),
      escapeHintId = useId();
    return { escapeHintId, statusId, titleId };
  },
  buildImagePopoverStrings = function buildImagePopoverStrings(
    properties: ImagePopoverModelProperties,
    image: ReturnType<typeof usePopoverImage>,
  ): ImagePopoverStrings {
    const collection = (properties.collectionName ?? "").trim(),
      announcement = popoverAnnouncement({
        availability: popoverAvailability(image),
        collection,
        noteLabel: properties.noteLabel,
        positionText: popoverPositionAnnouncement(
          properties.counterPosition,
          properties.counterTotal,
        ),
        sideLabel: popoverSideLabel(properties.side),
      });
    return { announcement, collection };
  },
  useImagePopoverPanZoom = function useImagePopoverPanZoom(
    properties: ImagePopoverModelProperties,
    image: ReturnType<typeof usePopoverImage>,
  ): ImagePopoverPanZoomState {
    const overlayReference = useRef<HTMLDivElement | null>(null),
      sourcePanZoom = useImagePanZoom({
        ...image,
        noteKey: properties.noteKey,
        overlayRef: overlayReference,
        src: properties.src,
        thumb: properties.thumb,
      }),
      panZoom: ImagePopoverPanZoomModel = {
        ...sourcePanZoom,
        getImageStyle: () => sourcePanZoom.imageStyle,
        getImageWrapStyle: () => sourcePanZoom.imageWrapStyle,
      };
    return { overlayReference, panZoom };
  },
  buildImageKeyBaseOptions = function buildImageKeyBaseOptions(
    properties: ImagePopoverModelProperties,
    image: ReturnType<typeof usePopoverImage>,
    view: ImagePopoverPanZoomState,
  ): ImageKeyBaseOptions {
    return {
      keyHeldRef: image.keyHeldRef,
      onClose: properties.onClose,
      onNext: properties.onNext,
      onPan: view.panZoom.panStep,
      onPreviewEnd: properties.onPreviewEnd,
      onPreviewStart: properties.onPreviewStart,
      onPrevious: properties.onPrevious,
    };
  },
  buildImageKeyViewOptions = function buildImageKeyViewOptions(
    view: ImagePopoverPanZoomState,
    image: ReturnType<typeof usePopoverImage>,
  ): ImageKeyViewOptions {
    return {
      onResetZoom: view.panZoom.resetZoom,
      onZoomIn: view.panZoom.zoomIn,
      onZoomOut: view.panZoom.zoomOut,
      overlayRef: view.overlayReference,
      pageWithKey: image.pageWithKey,
      pannable: view.panZoom.pannable,
      zoomed: view.panZoom.zoomed,
    };
  },
  useImagePopoverKeyboard = function useImagePopoverKeyboard(
    properties: ImagePopoverModelProperties,
    image: ReturnType<typeof usePopoverImage>,
    view: ImagePopoverPanZoomState,
  ): void {
    useImagePopoverKeys({
      ...buildImageKeyBaseOptions(properties, image, view),
      ...buildImageKeyViewOptions(view, image),
    });
  },
  useImagePopoverFocus = function useImagePopoverFocus(
    overlayReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    hasImage: boolean,
  ): void {
    useLayoutEffect(() => {
      overlayReference.current?.focus({ preventScroll: true });
    }, [overlayReference]);
    useLayoutEffect(() => {
      const overlay = overlayReference.current;
      if (hasImage || !overlay) {
        return;
      }
      if (
        !(document.activeElement instanceof Node) ||
        !overlay.contains(document.activeElement)
      ) {
        overlay.focus({ preventScroll: true });
      }
    }, [hasImage, overlayReference]);
  },
  useImagePopoverModel = function useImagePopoverModel(
    properties: ImagePopoverModelProperties,
  ): ImagePopoverModel {
    const ids = useImagePopoverIds(),
      image = usePopoverImage({ src: properties.src, thumb: properties.thumb }),
      view = useImagePopoverPanZoom(properties, image),
      strings = buildImagePopoverStrings(properties, image);
    useImagePopoverKeyboard(properties, image, view);
    useImagePopoverFocus(view.overlayReference, image.hasImage);
    return { ...ids, ...strings, image, ...view };
  },
  imagePopoverModelModule = {
    useImagePopoverModel,
  };

export default imagePopoverModelModule;
