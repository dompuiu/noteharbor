import noteFormModule, { type ImageSlot } from "../../lib/note-form";
import type { JSX } from "react";
import type ReadonlyNoteImages from "./note-image-slot-types";
import noteImageSlotHelpersModule from "./note-image-slot-helpers";

interface NoteImageSlotCardProperties {
  readonly images: ReadonlyNoteImages;
  readonly imagesGroupId: string;
  readonly slot: ImageSlot;
}

interface SlotPendingState {
  readonly hasPendingFile: boolean;
  readonly hasPendingImage: boolean;
  readonly isDeleted: boolean;
  readonly scrapedImageUrl: string | undefined;
}

interface SlotState {
  readonly hasExistingImage: boolean;
  readonly hasPendingFile: boolean;
  readonly hasPendingImage: boolean;
  readonly isDeleted: boolean;
  readonly isPasteTarget: boolean;
  readonly origin: string | undefined;
  readonly previewSrc: string | undefined;
  readonly scrapedImageUrl: string | undefined;
  readonly showGenerateOption: boolean;
}

interface SlotHeaderProperties {
  readonly hasSlotAction: boolean;
  readonly headerId: string;
  readonly images: ReadonlyNoteImages;
  readonly metaText: string;
  readonly previewSrc: string | undefined;
  readonly slot: ImageSlot;
  readonly slotActions: readonly SlotActionItem[];
  readonly slotName: string;
}

type SlotActionItem = ReturnType<
  typeof noteImageSlotHelpersModule.buildSlotActions
>[number];

const { hasEffectiveImage, pickImage } = noteFormModule,
  { buildSlotActions, slotContent, slotDropzoneClassName, slotMetaText } =
    noteImageSlotHelpersModule,
  resolveSlotPendingState = function resolveSlotPendingState(
    images: ReadonlyNoteImages,
    slot: ImageSlot,
  ): SlotPendingState {
    const pendingPreview = images.imagePreviews[slot.key],
      scrapedImageUrl = images.pendingScrapedImages[slot.key],
      hasPendingFile = Boolean(pendingPreview);
    return {
      hasPendingFile,
      hasPendingImage: hasPendingFile || Boolean(scrapedImageUrl),
      isDeleted: images.deletedSlots[slot.key] ?? false,
      scrapedImageUrl,
    };
  },
  hasFullImageAvailable = function hasFullImageAvailable(
    images: ReadonlyNoteImages,
    slot: ImageSlot,
  ): boolean {
    const isFullDeleted =
      images.deletedSlots[`image_${slot.type}_full`] ?? false;
    return hasEffectiveImage({
      currentImage: pickImage(images.currentImages, slot.type, "full"),
      isDeleted: isFullDeleted,
      pendingImage: images.pendingImages[`image_${slot.type}_full`],
    });
  },
  buildSlotState = function buildSlotState(
    properties: NoteImageSlotCardProperties,
  ): SlotState {
    const { images, slot } = properties,
      pendingState = resolveSlotPendingState(images, slot),
      currentImage = pickImage(images.currentImages, slot.type, slot.variant),
      hasFullImage = hasFullImageAvailable(images, slot);
    return {
      hasExistingImage: Boolean(currentImage) && !pendingState.isDeleted,
      hasPendingFile: pendingState.hasPendingFile,
      hasPendingImage: pendingState.hasPendingImage,
      isDeleted: pendingState.isDeleted,
      isPasteTarget: images.activePasteSlot === slot.key,
      origin: currentImage?.origin,
      previewSrc: images.slotPreviewSrc(slot),
      scrapedImageUrl: pendingState.scrapedImageUrl,
      showGenerateOption: slot.variant === "thumbnail" && hasFullImage,
    };
  },
  buildSlotMetaText = function buildSlotMetaText(state: SlotState): string {
    return slotMetaText({
      hasExistingImage: state.hasExistingImage,
      hasPendingImage: state.hasPendingImage,
      isDeleted: state.isDeleted,
      origin: state.origin,
    });
  },
  buildSlotActionsForState = function buildSlotActionsForState(
    properties: NoteImageSlotCardProperties,
    state: SlotState,
  ): readonly SlotActionItem[] {
    return buildSlotActions({
      hasExistingImage: state.hasExistingImage,
      hasPendingFile: state.hasPendingFile,
      hasPendingImage: state.hasPendingImage,
      images: properties.images,
      isDeleted: state.isDeleted,
      scrapedImageUrl: state.scrapedImageUrl,
      slot: properties.slot,
      slotName: `${properties.slot.label} image`,
    });
  },
  buildSlotHeaderProperties = function buildSlotHeaderProperties(
    properties: NoteImageSlotCardProperties,
    state: SlotState,
  ): SlotHeaderProperties {
    const slotActions = buildSlotActionsForState(properties, state);
    return {
      hasSlotAction: slotActions.some((item) => item.disabled !== true),
      headerId: `${properties.imagesGroupId}-${properties.slot.key}-label`,
      images: properties.images,
      metaText: buildSlotMetaText(state),
      previewSrc: state.previewSrc,
      slot: properties.slot,
      slotActions,
      slotName: `${properties.slot.label} image`,
    };
  },
  buildSlotContent = function buildSlotContent(
    state: SlotState,
    slotName: string,
  ): JSX.Element {
    return slotContent({
      isDeleted: state.isDeleted,
      isPasteTarget: state.isPasteTarget,
      previewSrc: state.previewSrc,
      slotName,
    });
  },
  buildSlotCardModel = function buildSlotCardModel(
    properties: NoteImageSlotCardProperties,
  ): SlotHeaderProperties & {
    readonly content: JSX.Element;
    readonly dropzoneClassName: string;
    readonly showGenerateOption: boolean;
  } {
    const state = buildSlotState(properties),
      headerProperties = buildSlotHeaderProperties(properties, state);
    return {
      ...headerProperties,
      content: buildSlotContent(state, headerProperties.slotName),
      dropzoneClassName: slotDropzoneClassName(state.isPasteTarget),
      showGenerateOption: state.showGenerateOption,
    };
  },
  noteImageSlotCardModelModule = {
    buildSlotCardModel,
  };

export default noteImageSlotCardModelModule;
