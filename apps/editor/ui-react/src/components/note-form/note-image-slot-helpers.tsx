import noteFormModule, { type ImageSlot } from "../../lib/note-form";
import ActionsMenu from "../actions-menu";
import type { JSX } from "react";
import type ReadonlyNoteImages from "./note-image-slot-types";

interface SlotActionItem {
  readonly danger?: boolean;
  readonly disabled?: boolean;
  readonly icon: string;
  readonly key: string;
  readonly label: string;
  readonly onSelect: () => void;
  readonly separated?: boolean;
}

interface BuildSlotActionsOptions {
  readonly hasExistingImage: boolean;
  readonly hasPendingFile: boolean;
  readonly hasPendingImage: boolean;
  readonly images: ReadonlyNoteImages;
  readonly isDeleted: boolean;
  readonly scrapedImageUrl: string | undefined;
  readonly slot: ImageSlot;
  readonly slotName: string;
}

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

const { slotOriginLabel } = noteFormModule,
  slotMetaText = function slotMetaText({
    hasExistingImage,
    hasPendingImage,
    isDeleted,
    origin,
  }: {
    readonly hasExistingImage: boolean;
    readonly hasPendingImage: boolean;
    readonly isDeleted: boolean;
    readonly origin: string | undefined;
  }): string {
    if (isDeleted) {
      return "Will delete";
    }

    if (hasPendingImage) {
      return "New image ready";
    }

    if (hasExistingImage) {
      return slotOriginLabel(origin);
    }
    return "";
  },
  scrapedActionItems = function scrapedActionItems({
    hasPendingFile,
    images,
    scrapedImageUrl,
    slot,
    slotName,
  }: BuildSlotActionsOptions): readonly SlotActionItem[] {
    if (
      scrapedImageUrl !== undefined &&
      scrapedImageUrl !== "" &&
      !hasPendingFile
    ) {
      return [
        {
          icon: "",
          key: "discard-scraped",
          label: `Discard scraped file for ${slotName}`,
          onSelect: (): void => {
            images.clearScrapedImage(slot.key);
          },
        },
      ];
    }
    return [];
  },
  buildSlotActions = function buildSlotActions(
    options: BuildSlotActionsOptions,
  ): readonly SlotActionItem[] {
    const {
      hasExistingImage,
      hasPendingFile,
      hasPendingImage,
      images,
      isDeleted,
      slot,
      slotName,
    } = options;
    return [
      {
        disabled: !hasPendingFile,
        icon: "",
        key: "clear",
        label: `Clear new file for ${slotName}`,
        onSelect: (): void => {
          images.clearSlotFile(slot);
        },
      },
      ...scrapedActionItems(options),
      {
        danger: true,
        disabled: !hasExistingImage && !hasPendingImage,
        icon: "",
        key: "delete",
        label: `Delete ${slotName}`,
        onSelect: (): void => {
          images.markSlotDeleted(slot);
        },
        separated: true,
      },
      {
        disabled: !isDeleted,
        icon: "",
        key: "undo",
        label: `Undo delete of ${slotName}`,
        onSelect: (): void => {
          images.undoSlotDelete(slot);
        },
      },
    ];
  },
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
  slotContent = function slotContent({
    isDeleted,
    isPasteTarget,
    previewSrc,
    slotName,
  }: SlotContentOptions): JSX.Element {
    if (previewSrc !== undefined && previewSrc !== "") {
      return (
        <img
          alt={`${slotName} preview`}
          className="image-dropzone-preview"
          src={previewSrc}
        />
      );
    }
    return (
      <div className="image-dropzone-empty">
        {emptySlotMessage(isDeleted, isPasteTarget)}
      </div>
    );
  },
  ImageSlotHeaderMeta = function ImageSlotHeaderMeta({
    hasSlotAction,
    images,
    metaText,
    previewSrc,
    slot,
    slotActions,
    slotName,
  }: ImageSlotHeaderMetaProperties): JSX.Element {
    return (
      <div className="image-slot-header-meta">
        {Boolean(metaText) && <p className="image-slot-meta">{metaText}</p>}
        {Boolean(slot.variant === "full" && previewSrc) && (
          <button
            aria-haspopup="dialog"
            aria-label={`View ${slotName}`}
            className="button image-slot-view"
            onClick={(
              event: LockedReactMouseEvent<LockedHTMLButtonElement>,
            ) => {
              images.openImagePreview(slot, event.currentTarget);
            }}
            title="Enlarge this scan in the Image popover, then step to 1:1"
            type="button"
          >
            View
          </button>
        )}
        {hasSlotAction && (
          <ActionsMenu items={slotActions} label={`${slotName} actions`} />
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
