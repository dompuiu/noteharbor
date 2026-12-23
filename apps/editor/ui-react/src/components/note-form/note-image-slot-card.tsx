import { type JSX, useRef } from "react";
import noteFormModule, { type ImageSlot } from "../../lib/note-form";
import type ReadonlyNoteImages from "./note-image-slot-types";
import domTypeGuards from "../../lib/dom-guards";
import noteImageSlotHelpersModule from "./note-image-slot-helpers";
import pastedImagesModule from "../../lib/pasted-images";

interface NoteImageSlotCardProperties {
  readonly images: ReadonlyNoteImages;
  readonly imagesGroupId: string;
  readonly slot: ImageSlot;
}

interface PastedImageClipboardEvent {
  readonly clipboardData: {
    readonly items: {
      readonly [Symbol.iterator]: () => Iterator<{
        readonly getAsFile: () => unknown;
        readonly type: string;
      }>;
    };
  };
  readonly preventDefault: () => void;
}

interface ImageDropEvent {
  readonly dataTransfer: {
    readonly files: Readonly<Record<number, LockedFile | undefined>>;
  };
  readonly preventDefault: () => void;
}

const { hasEffectiveImage, pickImage } = noteFormModule,
  { normalizePastedImageFile } = pastedImagesModule,
  {
    buildSlotActions,
    ImageSlotHeaderMeta,
    slotContent,
    slotDropzoneClassName,
    slotMetaText,
  } = noteImageSlotHelpersModule,
  getPastedImageFile = function getPastedImageFile(
    event: PastedImageClipboardEvent,
  ): LockedFile | undefined {
    const items = [...event.clipboardData.items],
      imageItem = items.find((item) => item.type.startsWith("image/")),
      file = imageItem?.getAsFile();
    if (file instanceof File) {
      return file;
    }
    return undefined;
  },
  applyPastedSlotFile = async function applyPastedSlotFile(
    event: PastedImageClipboardEvent,
    images: ReadonlyNoteImages,
    slot: ImageSlot,
  ): Promise<void> {
    const file = getPastedImageFile(event);
    if (!file) {
      return;
    }

    event.preventDefault();
    images.setSlotFile(slot, await normalizePastedImageFile(file));
  },
  NoteImageSlotCard = function NoteImageSlotCard({
    images,
    imagesGroupId,
    slot,
  }: NoteImageSlotCardProperties): JSX.Element {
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
      hasSlotAction = slotActions.some((item) => item.disabled !== true),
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
            images.setActivePasteSlot(
              (current: string | undefined): string | undefined => {
                if (current === slot.key) {
                  return undefined;
                }
                return current;
              },
            );
          }}
          onClick={(event: LockedReactMouseEvent<LockedHTMLButtonElement>) => {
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
          onPointerDown={(
            event: LockedReactPointerEvent<LockedHTMLButtonElement>,
          ) => {
            openPickerOnClickReference.current =
              document.activeElement ===
              domTypeGuards.requireElement(event.currentTarget);
          }}
          onDragOver={(event: LockedDOMEvent) => {
            event.preventDefault();
            images.setActivePasteSlot(slot.key);
          }}
          onDrop={(event: ImageDropEvent) => {
            event.preventDefault();
            images.setSlotFile(slot, event.dataTransfer.files[0]);
          }}
          onFocus={() => {
            images.setActivePasteSlot(slot.key);
          }}
          onPaste={(event: PastedImageClipboardEvent) => {
            void applyPastedSlotFile(event, images, slot);
          }}
          type="button"
        >
          {content}
        </button>
        {showGenerateOption && (
          <label className="image-generate-toggle">
            <input
              aria-describedby={headerId}
              checked={images.generatedThumbnails[slot.type]}
              onChange={(
                event: LockedReactChangeEvent<LockedHTMLInputElement>,
              ) => {
                images.setGeneratedThumbnail(slot.type, event.target.checked);
              }}
              type="checkbox"
            />
            <span>Generate thumbnail</span>
          </label>
        )}
        <input
          accept="image/*"
          className="image-slot-input"
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            images.setSlotFile(slot, event.target.files?.[0]);
          }}
          ref={(element: unknown): void => {
            Reflect.set(inputReferences.current, slot.key, element);
          }}
          type="file"
        />
      </div>
    );
  };

export default NoteImageSlotCard;
