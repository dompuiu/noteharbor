import { useRef } from "react";
import type { ClipboardEvent } from "react";
import { normalizePastedImageFile } from "../../lib/pastedImages";
import { imageSlots } from "../../lib/noteForm";
import type { NoteImagesController } from "../../lib/useNoteImages";
import { ActionsMenu } from "../ActionsMenu";

interface NoteImageSlotsProps {
  images: NoteImagesController;
  imagesGroupId: string;
}

function getPastedImageFile(
  event: ClipboardEvent<HTMLButtonElement>,
): File | null {
  const items = Array.from(event.clipboardData?.items ?? []);
  const imageItem = items.find((item) => item.type.startsWith("image/"));
  return imageItem?.getAsFile() ?? null;
}

export function NoteImageSlots({
  images,
  imagesGroupId,
}: NoteImageSlotsProps) {
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  // Whether the card was already focused when the pointer went down: a click
  // on an unfocused card only selects it, while a click on the selected card
  // opens its file picker.
  const openPickerOnClickRef = useRef(false);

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
          const currentImage = images.currentImages.find(
            (image) =>
              image.type === slot.type && image.variant === slot.variant,
          );
          const pendingPreview = images.imagePreviews[slot.key];
          const isDeleted = Boolean(images.deletedSlots[slot.key]);
          const pendingFullImage =
            images.pendingImages[`image_${slot.type}_full`];
          const fullImage = images.currentImages.find(
            (image) => image.type === slot.type && image.variant === "full",
          );
          const isFullDeleted = Boolean(
            images.deletedSlots[`image_${slot.type}_full`],
          );
          const hasFullImage = images.hasEffectiveImage({
            currentImage: fullImage ?? null,
            pendingImage: pendingFullImage,
            isDeleted: isFullDeleted,
          });
          const scrapedImageUrl = images.pendingScrapedImages[slot.key];
          const previewSrc = images.slotPreviewSrc(slot);
          const hasPendingFile = Boolean(pendingPreview);
          const hasPendingImage =
            hasPendingFile || Boolean(scrapedImageUrl);
          const hasExistingImage = Boolean(currentImage) && !isDeleted;
          const showGenerateOption =
            slot.variant === "thumbnail" && hasFullImage;
          const slotName = `${slot.label} image`;
          const headerId = `${imagesGroupId}-${slot.key}-label`;
          const isPasteTarget = images.activePasteSlot === slot.key;
          // Provenance and pending state are plain meta text, never a
          // status chip: that hue belongs to a message.
          const metaText = isDeleted
            ? "Will delete"
            : hasPendingImage
              ? "New image ready"
              : hasExistingImage
                ? images.slotOriginLabel(currentImage?.origin)
                : "";
          const slotActions = [
            {
              key: "clear",
              icon: "",
              label: `Clear new file for ${slotName}`,
              disabled: !hasPendingFile,
              onSelect: () => images.clearSlotFile(slot),
            },
            ...(scrapedImageUrl && !hasPendingFile
              ? [
                  {
                    key: "discard-scraped",
                    icon: "",
                    label: `Discard scraped file for ${slotName}`,
                    onSelect: () => images.clearScrapedImage(slot.key),
                  },
                ]
              : []),
            {
              key: "delete",
              icon: "",
              label: `Delete ${slotName}`,
              danger: true,
              disabled: !hasExistingImage && !hasPendingImage,
              onSelect: () => images.markSlotDeleted(slot),
              separated: true,
            },
            {
              key: "undo",
              icon: "",
              label: `Undo delete of ${slotName}`,
              disabled: !isDeleted,
              onSelect: () => images.undoSlotDelete(slot),
            },
          ];
          const hasSlotAction = slotActions.some((item) => !item.disabled);

          return (
            <div
              aria-labelledby={headerId}
              className={`image-slot-card image-slot-card--${slot.variant}`}
              key={slot.key}
              role="group"
            >
              <div className="image-slot-header">
                <strong id={headerId}>{slotName}</strong>
                <div className="image-slot-header-meta">
                  {metaText ? (
                    <p className="image-slot-meta">{metaText}</p>
                  ) : null}
                  {slot.variant === "full" && previewSrc ? (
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
                  ) : null}
                  {hasSlotAction ? (
                    <ActionsMenu
                      items={slotActions}
                      label={`${slotName} actions`}
                    />
                  ) : null}
                </div>
              </div>
              {/* The dropzone is the slot's one action: choosing a file,
                  dropping one, or pasting a screenshot all start here.
                  The first click only selects it, so the card holds
                  focus for a paste; a second click opens the picker. */}
              <button
                aria-label={`Choose or drop ${slotName}`}
                className={`image-dropzone${isPasteTarget ? " image-dropzone--active" : ""}`}
                onBlur={() =>
                  images.setActivePasteSlot((current) =>
                    current === slot.key ? null : current,
                  )
                }
                onClick={(event) => {
                  // `detail` is 0 for keyboard and assistive activation,
                  // which opens the picker on the already-selected card.
                  const opensPicker =
                    event.detail === 0 || openPickerOnClickRef.current;
                  openPickerOnClickRef.current = false;
                  images.setActivePasteSlot(slot.key);
                  // Clicking a button does not focus it on every
                  // platform, and paste needs the card to hold focus.
                  event.currentTarget.focus();
                  if (opensPicker) {
                    inputRefs.current[slot.key]?.click();
                  }
                }}
                onPointerDown={(event) => {
                  openPickerOnClickRef.current =
                    document.activeElement === event.currentTarget;
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  images.setActivePasteSlot(slot.key);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  images.setSlotFile(slot, event.dataTransfer.files?.[0]);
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
                {previewSrc ? (
                  <img
                    alt={`${slotName} preview`}
                    className="image-dropzone-preview"
                    src={previewSrc}
                  />
                ) : (
                  <div className="image-dropzone-empty">
                    {isDeleted
                      ? "Image will be removed"
                      : isPasteTarget
                        ? "Press Ctrl/Cmd+V to paste, or click again to choose a file"
                        : "Choose, drop, or paste an image"}
                  </div>
                )}
              </button>
              {showGenerateOption ? (
                <label className="image-generate-toggle">
                  <input
                    aria-describedby={headerId}
                    checked={images.generatedThumbnails[slot.type]}
                    onChange={(event) =>
                      images.setGeneratedThumbnail(
                        slot.type,
                        event.target.checked,
                      )
                    }
                    type="checkbox"
                  />
                  <span>Generate thumbnail</span>
                </label>
              ) : null}
              <input
                accept="image/*"
                className="image-slot-input"
                onChange={(event) =>
                  images.setSlotFile(slot, event.target.files?.[0])
                }
                ref={(element) => {
                  inputRefs.current[slot.key] = element;
                }}
                type="file"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
