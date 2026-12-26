"use no memo";

import ActionsMenu from "../actions-menu";
import type { ImageSlot } from "../../lib/note-form";
import type { JSX } from "react";
import type ReadonlyNoteImages from "./note-image-slot-types";
import noteImageSlotActionsModule from "./note-image-slot-actions";

type SlotActionItem = ReturnType<
  typeof noteImageSlotActionsModule.buildSlotActions
>[number];

interface ImageSlotHeaderMetaProperties {
  readonly hasSlotAction: boolean;
  readonly images: ReadonlyNoteImages;
  readonly metaText: string;
  readonly previewSrc: string | undefined;
  readonly slot: ImageSlot;
  readonly slotActions: readonly SlotActionItem[];
  readonly slotName: string;
}

interface SlotContentOptions {
  readonly isDeleted: boolean;
  readonly isPasteTarget: boolean;
  readonly previewSrc: string | undefined;
  readonly slotName: string;
}

interface ImageSlotMetaTextProperties {
  readonly metaText: string;
}

const { buildSlotActions, slotMetaText } = noteImageSlotActionsModule,
  slotDropzoneClassName = function slotDropzoneClassName(
    isPasteTarget: boolean,
  ): string {
    if (isPasteTarget) {
      return " image-dropzone--active";
    }
    return "";
  },
  emptySlotMessage = function emptySlotMessage(
    isDeleted: boolean,
    isPasteTarget: boolean,
  ): string {
    if (isDeleted) {
      return "Image will be removed";
    }
    if (isPasteTarget) {
      return "Press Ctrl/Cmd+V to paste, or click again to choose a file";
    }
    return "Choose, drop, or paste an image";
  },
  ImageSlotPreview = function ImageSlotPreview(
    properties: SlotContentOptions,
  ): JSX.Element {
    return (
      <img
        alt={`${properties.slotName} preview`}
        className="image-dropzone-preview"
        src={properties.previewSrc}
      />
    );
  },
  slotContent = function slotContent(options: SlotContentOptions): JSX.Element {
    if (options.previewSrc !== undefined && options.previewSrc !== "") {
      return <ImageSlotPreview {...options} />;
    }
    return (
      <div className="image-dropzone-empty">
        {emptySlotMessage(options.isDeleted, options.isPasteTarget)}
      </div>
    );
  },
  createViewButtonClickHandler = function createViewButtonClickHandler(
    properties: ImageSlotHeaderMetaProperties,
  ): (event: LockedReactMouseEvent<LockedHTMLButtonElement>) => void {
    return function handleViewClick(event): void {
      properties.images.openImagePreview(properties.slot, event.currentTarget);
    };
  },
  ImageSlotViewButton = function ImageSlotViewButton(
    properties: ImageSlotHeaderMetaProperties,
  ): JSX.Element {
    return (
      <button
        aria-haspopup="dialog"
        aria-label={`View ${properties.slotName}`}
        className="button image-slot-view"
        onClick={createViewButtonClickHandler(properties)}
        title="Enlarge this scan in the Image popover, then step to 1:1"
        type="button"
      >
        View
      </button>
    );
  },
  ImageSlotMetaText = function ImageSlotMetaText(
    properties: ImageSlotMetaTextProperties,
  ): JSX.Element {
    return <p className="image-slot-meta">{properties.metaText}</p>;
  },
  hasFullPreview = function hasFullPreview(
    properties: ImageSlotHeaderMetaProperties,
  ): boolean {
    return (
      properties.slot.variant === "full" &&
      properties.previewSrc !== undefined &&
      properties.previewSrc.length > 0
    );
  },
  ImageSlotHeaderMeta = function ImageSlotHeaderMeta(
    properties: ImageSlotHeaderMetaProperties,
  ): JSX.Element {
    return (
      <div className="image-slot-header-meta">
        {properties.metaText.length > 0 && (
          <ImageSlotMetaText metaText={properties.metaText} />
        )}
        {hasFullPreview(properties) && <ImageSlotViewButton {...properties} />}
        {properties.hasSlotAction && (
          <ActionsMenu
            items={properties.slotActions}
            label={`${properties.slotName} actions`}
          />
        )}
      </div>
    );
  },
  noteImageSlotHelpersModule = {
    ImageSlotHeaderMeta,
    buildSlotActions,
    slotContent,
    slotDropzoneClassName,
    slotMetaText,
  };

export default noteImageSlotHelpersModule;
