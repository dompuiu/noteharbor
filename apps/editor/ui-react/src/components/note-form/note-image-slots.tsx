import { type ClipboardEvent, useRef } from "react";
import noteFormModule, { type ImageSlot } from "../../lib/note-form";
import ActionsMenu from "../actions-menu";
import type { NoteImagesController } from "../../lib/use-note-images";
import pastedImagesModule from "../../lib/pasted-images";

interface NoteImageSlotsProperties {
  images: NoteImagesController;
  imagesGroupId: string;
}

interface NoteImageSlotCardProperties {
  images: NoteImagesController;
  imagesGroupId: string;
  slot: ImageSlot;
}

interface SlotActionItem {
  danger?: boolean;
  disabled?: boolean;
  icon: string;
  key: string;
  label: string;
  onSelect: () => void;
  separated?: boolean;
}

interface BuildSlotActionsOptions {
  hasExistingImage: boolean;
  hasPendingFile: boolean;
  hasPendingImage: boolean;
  images: NoteImagesController;
  isDeleted: boolean;
  scrapedImageUrl: string | undefined;
  slot: ImageSlot;
  slotName: string;
}

interface ImageSlotHeaderMetaProperties {
  hasSlotAction: boolean;
  images: NoteImagesController;
  metaText: string;
  previewSrc: string | undefined;
  slot: ImageSlot;
  slotActions: SlotActionItem[];
  slotName: string;
}

interface SlotContentOptions {
  isDeleted: boolean;
  isPasteTarget: boolean;
  previewSrc: string | undefined;
  slotName: string;
}

const { hasEffectiveImage, imageSlots, pickImage, slotOriginLabel } =
    noteFormModule,
  { normalizePastedImageFile } = pastedImagesModule,
  getPastedImageFile = function getPastedImageFile(
    event: ClipboardEvent<HTMLButtonElement>,
  ): File | undefined {
    const items = [...event.clipboardData.items],
      imageItem = items.find((item) => item.type.startsWith("image/"));
    return imageItem?.getAsFile() ?? undefined;
  },
  slotMetaText = function slotMetaText({
    hasExistingImage,
    hasPendingImage,
    isDeleted,
    origin,
  }: {
    hasExistingImage: boolean;
    hasPendingImage: boolean;
    isDeleted: boolean;
    origin: string | undefined;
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
  }: BuildSlotActionsOptions): SlotActionItem[] {
    if (scrapedImageUrl && !hasPendingFile) {
      return [
        {
          icon: "",
          key: "discard-scraped",
          label: `Discard scraped file for ${slotName}`,
          onSelect: () => images.clearScrapedImage(slot.key),
        },
      ];
    }
    return [];
  },
  buildSlotActions = function buildSlotActions(
    options: BuildSlotActionsOptions,
  ): SlotActionItem[] {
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
        onSelect: () => images.clearSlotFile(slot),
      },
      ...scrapedActionItems(options),
      {
        danger: true,
        disabled: !hasExistingImage && !hasPendingImage,
        icon: "",
        key: "delete",
        label: `Delete ${slotName}`,
        onSelect: () => images.markSlotDeleted(slot),
        separated: true,
      },
      {
        disabled: !isDeleted,
        icon: "",
        key: "undo",
        label: `Undo delete of ${slotName}`,
        onSelect: () => images.undoSlotDelete(slot),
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
  }: SlotContentOptions) {
    if (previewSrc) {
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
  }: ImageSlotHeaderMetaProperties) {
    return (
      <div className="image-slot-header-meta">
        {Boolean(metaText) && <p className="image-slot-meta">{metaText}</p>}
        {Boolean(slot.variant === "full" && previewSrc) && (
          <button
            aria-haspopup="dialog"
            aria-label={`View ${slotName}`}
            className="button image-slot-view"
            onClick={(event) =>
              images.openImagePreview(slot, event.currentTarget)
            }
            title="Enlarge this scan in the Image popover, then step to 1:1"
            type="button"
          >
            View
          </button>
        )}
        {Boolean(hasSlotAction) && (
          <ActionsMenu items={slotActions} label={`${slotName} actions`} />
        )}
      </div>
    );
  },
  NoteImageSlotCard = function NoteImageSlotCard({
    images,
    imagesGroupId,
    slot,
  }: NoteImageSlotCardProperties) {
    const inputReferences = useRef<Record<string, HTMLInputElement | null>>({}),
      // Whether the card was already focused when the pointer went down: a click
      // On an unfocused card only selects it, while a click on the selected card
      // Opens its file picker.
      openPickerOnClickReference = useRef(false),
      currentImage = pickImage(images.currentImages, slot.type, slot.variant),
      pendingPreview = images.imagePreviews[slot.key],
      isDeleted = images.deletedSlots[slot.key] ?? false,
      pendingFullImage = images.pendingImages[`image_${slot.type}_full`],
      fullImage = pickImage(images.currentImages, slot.type, "full"),
      isFullDeleted = images.deletedSlots[`image_${slot.type}_full`] ?? false,
      hasFullImage = hasEffectiveImage({
        currentImage: fullImage,
        isDeleted: isFullDeleted,
        pendingImage: pendingFullImage,
      }),
      scrapedImageUrl = images.pendingScrapedImages[slot.key],
      previewSource = images.slotPreviewSrc(slot),
      hasPendingFile = Boolean(pendingPreview),
      hasPendingImage = hasPendingFile || Boolean(scrapedImageUrl),
      hasExistingImage = Boolean(currentImage) && !isDeleted,
      showGenerateOption = slot.variant === "thumbnail" && hasFullImage,
      slotName = `${slot.label} image`,
      headerId = `${imagesGroupId}-${slot.key}-label`,
      isPasteTarget = images.activePasteSlot === slot.key,
      // Provenance and pending state are plain meta text, never a status chip:
      // That hue belongs to a message.
      metaText = slotMetaText({
        hasExistingImage,
        hasPendingImage,
        isDeleted,
        origin: currentImage?.origin,
      }),
      slotActions = buildSlotActions({
        hasExistingImage,
        hasPendingFile,
        hasPendingImage,
        images,
        isDeleted,
        scrapedImageUrl,
        slot,
        slotName,
      }),
      hasSlotAction = slotActions.some((item) => !item.disabled),
      resolvedClassName = slotDropzoneClassName(isPasteTarget),
      content = slotContent({
        isDeleted,
        isPasteTarget,
        previewSrc: previewSource,
        slotName,
      });

    return (
      <div
        aria-labelledby={headerId}
        className={`image-slot-card image-slot-card--${slot.variant}`}
        role="group"
      >
        <div className="image-slot-header">
          <strong id={headerId}>{slotName}</strong>
          <ImageSlotHeaderMeta
            hasSlotAction={hasSlotAction}
            images={images}
            metaText={metaText}
            previewSrc={previewSource}
            slot={slot}
            slotActions={slotActions}
            slotName={slotName}
          />
        </div>
        {/* The dropzone is the slot's one action: choosing a file, dropping
          one, or pasting a screenshot all start here. The first click only
          selects it, so the card holds focus for a paste; a second click
          opens the picker. */}
        <button
          aria-label={`Choose or drop ${slotName}`}
          className={`image-dropzone${resolvedClassName}`}
          onBlur={() => {
            const returnValue = images.setActivePasteSlot((current) => {
              if (current === slot.key) {
                return;
              }
              return current;
            });
            return returnValue;
          }}
          onClick={(event) => {
            // `detail` is 0 for keyboard and assistive activation, which opens
            // The picker on the already-selected card.
            const opensPicker =
              event.detail === 0 || openPickerOnClickReference.current;
            openPickerOnClickReference.current = false;
            images.setActivePasteSlot(slot.key);
            // Clicking a button does not focus it on every platform, and paste
            // Needs the card to hold focus.
            event.currentTarget.focus();
            if (opensPicker) {
              inputReferences.current[slot.key]?.click();
            }
          }}
          onPointerDown={(event) => {
            openPickerOnClickReference.current =
              document.activeElement === event.currentTarget;
          }}
          onDragOver={(event) => {
            event.preventDefault();
            images.setActivePasteSlot(slot.key);
          }}
          onDrop={(event) => {
            event.preventDefault();
            images.setSlotFile(slot, event.dataTransfer.files[0]);
          }}
          onFocus={() => images.setActivePasteSlot(slot.key)}
          onPaste={async (event) => {
            const file = getPastedImageFile(event);
            if (!file) {
              return;
            }

            event.preventDefault();
            images.setSlotFile(slot, await normalizePastedImageFile(file));
          }}
          type="button"
        >
          {content}
        </button>
        {Boolean(showGenerateOption) && (
          <label className="image-generate-toggle">
            <input
              aria-describedby={headerId}
              checked={images.generatedThumbnails[slot.type]}
              onChange={(event) =>
                images.setGeneratedThumbnail(slot.type, event.target.checked)
              }
              type="checkbox"
            />
            <span>Generate thumbnail</span>
          </label>
        )}
        <input
          accept="image/*"
          className="image-slot-input"
          onChange={(event) =>
            images.setSlotFile(slot, event.target.files?.[0])
          }
          ref={(element) => {
            inputReferences.current[slot.key] = element;
          }}
          type="file"
        />
      </div>
    );
  },
  NoteImageSlots = function NoteImageSlots({
    images,
    imagesGroupId,
  }: NoteImageSlotsProperties) {
    return (
      <div
        aria-labelledby={`${imagesGroupId}-label`}
        className="field-block full-span"
        role="group"
      >
        {/* One group for the four Note images, so each card's image controls
          are announced as part of a named set instead of a run. */}
        <span id={`${imagesGroupId}-label`}>Note images</span>
        <div className="image-slot-grid">
          {imageSlots.map((slot) => {
            const returnValue = (
              <NoteImageSlotCard
                images={images}
                imagesGroupId={imagesGroupId}
                key={slot.key}
                slot={slot}
              />
            );
            return returnValue;
          })}
        </div>
      </div>
    );
  };

export default NoteImageSlots;
