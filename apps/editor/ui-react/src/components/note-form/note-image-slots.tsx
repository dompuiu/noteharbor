import { type Dispatch, type JSX, type SetStateAction, useRef } from "react";
import noteFormModule, { type ImageSlot } from "../../lib/note-form";
import ActionsMenu from "../actions-menu";
import type DomainTypes from "../../types/domain";
import domTypeGuards from "../../lib/dom-guards";
import pastedImagesModule from "../../lib/pasted-images";

interface ReadonlyNoteImages {
  readonly activePasteSlot: string | undefined;
  readonly clearScrapedImage: (slotKey: string) => void;
  readonly clearSlotFile: (slot: ImageSlot) => void;
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ImageSlot["type"], boolean>>;
  readonly imagePreviews: Readonly<Record<string, string>>;
  readonly markSlotDeleted: (slot: ImageSlot) => void;
  readonly openImagePreview: (
    slot: ImageSlot,
    trigger: LockedHTMLButtonElement,
  ) => void;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
  readonly setActivePasteSlot: Dispatch<SetStateAction<string | undefined>>;
  readonly setGeneratedThumbnail: (
    type: ImageSlot["type"],
    isChecked: boolean,
  ) => void;
  readonly setSlotFile: (slot: ImageSlot, file: LockedFile | undefined) => void;
  readonly slotPreviewSrc: (slot: ImageSlot | undefined) => string;
  readonly undoSlotDelete: (slot: ImageSlot) => void;
}

interface NoteImageSlotsProperties {
  readonly images: ReadonlyNoteImages;
  readonly imagesGroupId: string;
}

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

const { hasEffectiveImage, imageSlots, pickImage, slotOriginLabel } =
    noteFormModule,
  { normalizePastedImageFile } = pastedImagesModule,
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
  },
  NoteImageSlots = function NoteImageSlots({
    images,
    imagesGroupId,
  }: NoteImageSlotsProperties): JSX.Element {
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
