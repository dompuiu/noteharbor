/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/sort-imports, typescript/consistent-return, typescript/prefer-readonly-parameter-types, unicorn/no-null -- Image slot cards share file, drop, paste, generate, and action-menu state. */
import { For, Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import ActionsMenu from "../actions-menu";
import type { NoteImagesModel } from "../../lib/use-note-images";
import domTypeGuards from "../../lib/dom-guards";
import noteFormModule, { type ImageSlot } from "../../lib/note-form";
import pastedImagesModule from "../../lib/pasted-images";

interface NoteImageSlotsProperties {
  readonly images: NoteImagesModel;
  readonly imagesGroupId: string;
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
interface SlotCardState {
  readonly hasExistingImage: boolean;
  readonly hasPendingFile: boolean;
  readonly hasPendingImage: boolean;
  readonly isDeleted: boolean;
  readonly isPasteTarget: boolean;
  readonly metaText: string;
  readonly previewSrc: string;
  readonly showGenerateOption: boolean;
  readonly slotActions: readonly SlotActionItem[];
}

const { hasEffectiveImage, imageSlots, pickImage, slotOriginLabel } =
    noteFormModule,
  { normalizePastedImageFile } = pastedImagesModule,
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
  resolveSlotState = function resolveSlotState(
    images: NoteImagesModel,
    slot: ImageSlot,
  ): SlotCardState {
    const pendingPreview = images.imagePreviews[slot.key],
      scrapedImageUrl = images.pendingScrapedImages[slot.key],
      hasPendingFile = Boolean(pendingPreview),
      hasPendingImage = hasPendingFile || Boolean(scrapedImageUrl),
      isDeleted = images.deletedSlots[slot.key] ?? false,
      currentImage = pickImage(images.currentImages, slot.type, slot.variant),
      hasFullImage = hasEffectiveImage({
        currentImage: pickImage(images.currentImages, slot.type, "full"),
        isDeleted: images.deletedSlots[`image_${slot.type}_full`] ?? false,
        pendingImage: images.pendingImages[`image_${slot.type}_full`],
      }),
      hasExistingImage = Boolean(currentImage) && !isDeleted,
      origin = currentImage?.origin,
      metaText = (function resolveMeta(): string {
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
      })(),
      slotName = `${slot.label} image`,
      slotActions: SlotActionItem[] = [
        {
          disabled: !hasPendingFile,
          icon: "",
          key: "clear",
          label: `Clear new file for ${slotName}`,
          onSelect: (): void => {
            images.clearSlotFile(slot);
          },
        },
      ];
    if (
      scrapedImageUrl !== undefined &&
      scrapedImageUrl !== "" &&
      !hasPendingFile
    ) {
      slotActions.push({
        icon: "",
        key: "discard-scraped",
        label: `Discard scraped file for ${slotName}`,
        onSelect: (): void => {
          images.clearScrapedImage(slot.key);
        },
      });
    }
    slotActions.push(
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
    );
    return {
      hasExistingImage,
      hasPendingFile,
      hasPendingImage,
      isDeleted,
      isPasteTarget: images.activePasteSlot === slot.key,
      metaText,
      previewSrc: images.slotPreviewSrc(slot),
      showGenerateOption: slot.variant === "thumbnail" && hasFullImage,
      slotActions,
    };
  },
  ImageSlotCard = function ImageSlotCard(properties: {
    readonly images: NoteImagesModel;
    readonly imagesGroupId: string;
    readonly slot: ImageSlot;
  }): JSX.Element {
    const fileInputReference: LockedReferenceObject<LockedHTMLInputElement | null> =
        { current: null },
      openPickerReference: LockedReferenceObject<boolean> = { current: false },
      slotName = (): string => `${properties.slot.label} image`,
      headerId = (): string =>
        `${properties.imagesGroupId}-${properties.slot.key}-label`,
      state = createMemo((): SlotCardState =>
        resolveSlotState(properties.images, properties.slot),
      ),
      hasSlotAction = (): boolean =>
        state().slotActions.some((item) => item.disabled !== true),
      handleBlur = function handleBlur(): void {
        properties.images.setActivePasteSlot((current) => {
          if (current === properties.slot.key) {
            return;
          }
          return current;
        });
      },
      handlePointerDown = function handlePointerDown(
        event: LockedDOMPointerEvent<LockedHTMLButtonElement> & {
          readonly currentTarget: LockedHTMLButtonElement;
        },
      ): void {
        openPickerReference.current =
          document.activeElement ===
          domTypeGuards.requireElement(event.currentTarget);
      },
      handleClick = function handleClick(event: LockedDOMButtonEvent): void {
        const opensPicker = event.detail === 0 || openPickerReference.current;
        openPickerReference.current = false;
        properties.images.setActivePasteSlot(properties.slot.key);
        event.currentTarget.focus();
        if (opensPicker) {
          fileInputReference.current?.click();
        }
      },
      handleDragOver = function handleDragOver(event: LockedDOMEvent): void {
        event.preventDefault();
        properties.images.setActivePasteSlot(properties.slot.key);
      },
      handleDrop = function handleDrop(
        event: LockedDOMDragEvent<LockedHTMLButtonElement>,
      ): void {
        event.preventDefault();
        properties.images.setSlotFile(
          properties.slot,
          event.dataTransfer?.files[0],
        );
      },
      handlePaste = function handlePaste(event: LockedDOMClipboardEvent): void {
        if (!event.clipboardData) {
          return;
        }
        const items = [...event.clipboardData.items],
          imageItem = items.find((item) => item.type.startsWith("image/")),
          file = imageItem?.getAsFile();
        if (!(file instanceof File)) {
          return;
        }
        event.preventDefault();
        void normalizePastedImageFile(file).then((normalized) => {
          properties.images.setSlotFile(properties.slot, normalized);
        });
      },
      handleFileChange = function handleFileChange(
        event: LockedDOMChangeEvent<LockedHTMLInputElement>,
      ): void {
        properties.images.setSlotFile(
          properties.slot,
          event.currentTarget.files?.[0],
        );
      },
      handleGenerateChange = function handleGenerateChange(
        event: LockedDOMChangeEvent<LockedHTMLInputElement>,
      ): void {
        properties.images.setGeneratedThumbnail(
          properties.slot.type,
          event.currentTarget.checked,
        );
      };

    return (
      <div
        aria-labelledby={headerId()}
        class={`image-slot-card image-slot-card--${properties.slot.variant}`}
        role="group"
      >
        <div class="image-slot-header">
          <strong id={headerId()}>{slotName()}</strong>
          <div class="image-slot-header-meta">
            <Show when={state().metaText.length > 0}>
              <p class="image-slot-meta">{state().metaText}</p>
            </Show>
            <Show
              when={
                properties.slot.variant === "full" &&
                state().previewSrc.length > 0
              }
            >
              <button
                aria-haspopup="dialog"
                aria-label={`View ${slotName()}`}
                class="button image-slot-view"
                onClick={(event): void => {
                  properties.images.openImagePreview(
                    properties.slot,
                    event.currentTarget,
                  );
                }}
                title="Enlarge this scan in the Image popover, then step to 1:1"
                type="button"
              >
                View
              </button>
            </Show>
            <Show when={hasSlotAction()}>
              <ActionsMenu
                items={state().slotActions}
                label={`${slotName()} actions`}
              />
            </Show>
          </div>
        </div>
        <button
          aria-label={`Choose or drop ${slotName()}`}
          class={[
            "image-dropzone",
            { "image-dropzone--active": state().isPasteTarget },
          ]}
          onBlur={handleBlur}
          onClick={handleClick}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onFocus={(): void => {
            properties.images.setActivePasteSlot(properties.slot.key);
          }}
          onPaste={handlePaste}
          onPointerDown={handlePointerDown}
          type="button"
        >
          <Show
            when={state().previewSrc.length > 0}
            fallback={
              <div class="image-dropzone-empty">
                {emptySlotMessage(state().isDeleted, state().isPasteTarget)}
              </div>
            }
          >
            <img
              alt={`${slotName()} preview`}
              class="image-dropzone-preview"
              src={state().previewSrc}
            />
          </Show>
        </button>
        <Show when={state().showGenerateOption}>
          <label class="image-generate-toggle">
            <input
              aria-describedby={headerId()}
              checked={
                properties.images.generatedThumbnails[properties.slot.type]
              }
              onChange={handleGenerateChange}
              type="checkbox"
            />
            <span>Generate thumbnail</span>
          </label>
        </Show>
        <input
          accept="image/*"
          class="image-slot-input"
          onChange={handleFileChange}
          ref={(element: LockedHTMLInputElement | null): void => {
            fileInputReference.current = element;
          }}
          type="file"
        />
      </div>
    );
  },
  NoteImageSlots = function NoteImageSlots(
    properties: NoteImageSlotsProperties,
  ): JSX.Element {
    return (
      <div
        aria-labelledby={`${properties.imagesGroupId}-label`}
        class="field-block full-span"
        role="group"
      >
        <span id={`${properties.imagesGroupId}-label`}>Note images</span>
        <div class="image-slot-grid">
          <For each={imageSlots}>
            {(slot) => {
              return (
                <ImageSlotCard
                  images={properties.images}
                  imagesGroupId={properties.imagesGroupId}
                  slot={slot}
                />
              );
            }}
          </For>
        </div>
      </div>
    );
  };

export default NoteImageSlots;
