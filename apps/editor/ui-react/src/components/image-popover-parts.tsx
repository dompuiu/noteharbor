"use no memo";

import type { ComponentProps, JSX } from "react";
import ImagePopoverSurface from "./image-popover-surface";
import ModalBackdrop from "./modal-backdrop";
import imagePopoverChromeModule from "./image-popover-chrome";
import type imagePopoverModelModule from "./image-popover-model";

type ImagePopoverModel = ReturnType<
  typeof imagePopoverModelModule.useImagePopoverModel
>;
type ImagePopoverChromeProperties = ComponentProps<
  typeof imagePopoverChromeModule.ImagePopoverChrome
>;
type ImagePopoverSurfaceProperties = ComponentProps<typeof ImagePopoverSurface>;
type ModalBackdropProperties = ComponentProps<typeof ModalBackdrop>;

type ImagePopoverProperties = Parameters<
  typeof imagePopoverModelModule.useImagePopoverModel
>[0];

interface ImagePopoverPartsProperties {
  readonly model: ImagePopoverModel;
  readonly properties: ImagePopoverProperties;
}

type BackdropProperties = ModalBackdropProperties;
type ChromeBaseProperties = Pick<
  ImagePopoverChromeProperties,
  | "announcement"
  | "availableSides"
  | "collection"
  | "counterPosition"
  | "counterTotal"
  | "hasSource"
  | "noteLabel"
>;
type ChromeViewProperties = Pick<
  ImagePopoverChromeProperties,
  | "onClose"
  | "onJump"
  | "onSelectSide"
  | "panZoom"
  | "side"
  | "statusId"
  | "titleId"
>;
type SurfaceStaticProperties = Pick<
  ImagePopoverSurfaceProperties,
  | "alt"
  | "canGoNext"
  | "canGoPrevious"
  | "image"
  | "onEdit"
  | "onNext"
  | "onPrevious"
  | "placeholderText"
  | "src"
  | "thumb"
>;

const { ImagePopoverChrome, POPOVER_SIDES } = imagePopoverChromeModule,
  clickPopoverScrim = function clickPopoverScrim(
    panZoom: { readonly resetZoom: () => void; readonly zoomed: boolean },
    onClose: () => void,
  ): void {
    if (panZoom.zoomed) {
      panZoom.resetZoom();
      return;
    }
    onClose();
  },
  buildBackdropProperties = function buildBackdropProperties(
    properties: ImagePopoverPartsProperties,
  ): BackdropProperties {
    const { model, properties: popover } = properties;
    return {
      ariaDescribedBy: `${model.escapeHintId} ${model.statusId}`,
      ariaLabelledBy: model.titleId,
      backdropClassName: "image-popover-overlay",
      onBackdropClick: (): void => {
        clickPopoverScrim(model.panZoom, popover.onClose);
      },
      panelClassName: "image-popover-content",
      panelRef: model.overlayReference,
    };
  },
  buildChromeBaseProperties = function buildChromeBaseProperties(
    properties: ImagePopoverPartsProperties,
  ): ChromeBaseProperties {
    const { model, properties: popover } = properties;
    return {
      announcement: model.announcement,
      availableSides: popover.availableSides ?? [],
      collection: model.collection,
      counterPosition: popover.counterPosition,
      counterTotal: popover.counterTotal,
      hasSource: model.image.hasSource,
      noteLabel: popover.noteLabel,
    };
  },
  buildChromeViewProperties = function buildChromeViewProperties(
    properties: ImagePopoverPartsProperties,
  ): ChromeViewProperties {
    const { model, properties: popover } = properties;
    return {
      onClose: popover.onClose,
      onJump: popover.onJump,
      onSelectSide: popover.onSelectSide,
      panZoom: model.panZoom,
      side: popover.side,
      statusId: model.statusId,
      titleId: model.titleId,
    };
  },
  buildSurfaceStaticProperties = function buildSurfaceStaticProperties(
    properties: ImagePopoverPartsProperties,
  ): SurfaceStaticProperties {
    const { model, properties: popover } = properties;
    return {
      alt: popover.alt,
      canGoNext: popover.canGoNext,
      canGoPrevious: popover.canGoPrevious,
      image: model.image,
      onEdit: popover.onEdit,
      onNext: popover.onNext,
      onPrevious: popover.onPrevious,
      placeholderText: popover.placeholderText,
      src: popover.src,
      thumb: popover.thumb,
    };
  },
  ImagePopoverAnnouncer = function ImagePopoverAnnouncer({
    escapeHintId,
  }: {
    readonly escapeHintId: string;
  }): JSX.Element {
    return (
      <span className="image-popover-announcer" id={escapeHintId}>
        Escape returns a zoomed image to Fit, then closes the preview.
      </span>
    );
  },
  ImagePopoverChromeElement = function ImagePopoverChromeElement(
    properties: ImagePopoverPartsProperties,
  ): JSX.Element {
    const chromeProperties = {
      ...buildChromeBaseProperties(properties),
      ...buildChromeViewProperties(properties),
    };
    return <ImagePopoverChrome {...chromeProperties} />;
  },
  ImagePopoverSurfaceElement = function ImagePopoverSurfaceElement(
    properties: ImagePopoverPartsProperties,
  ): JSX.Element {
    const surfaceProperties: ImagePopoverSurfaceProperties = {
      ...buildSurfaceStaticProperties(properties),
      panZoom: properties.model.panZoom,
    };
    return <ImagePopoverSurface {...surfaceProperties} />;
  },
  ImagePopoverContent = function ImagePopoverContent(
    properties: ImagePopoverPartsProperties,
  ): JSX.Element {
    return (
      <ModalBackdrop {...buildBackdropProperties(properties)}>
        <ImagePopoverAnnouncer escapeHintId={properties.model.escapeHintId} />
        <ImagePopoverChromeElement {...properties} />
        <ImagePopoverSurfaceElement {...properties} />
      </ModalBackdrop>
    );
  },
  imagePopoverPartsModule = {
    ImagePopoverContent,
    POPOVER_SIDES,
  };

export default imagePopoverPartsModule;
