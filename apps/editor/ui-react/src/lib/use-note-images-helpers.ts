import type {
  ImageActionContext,
  ImagePreviewSources,
  UseNoteImagesResult,
} from "./use-note-images-types";
import noteFormModule, { type ImageSlot } from "./note-form";
import type DomainTypes from "../types/domain";
import type UseNoteImagesModelTypes from "./use-note-images-model-types";
import noteImageActionsModule from "./note-image-actions";
import noteImagePreviewModule from "./note-image-preview";
import tableCellsModule from "./table-cells";

type ImageUiState = UseNoteImagesModelTypes["ImageUiState"];
type SlotPreviewOptions = UseNoteImagesModelTypes["SlotPreviewOptions"];

const { imageSlots, pickImage } = noteFormModule,
  { versionedImagePath } = tableCellsModule,
  { buildImagePreviewData, emptyGeneratedThumbnails, firstNonEmptyString } =
    noteImagePreviewModule,
  {
    clearScrapedImageAction,
    clearSlotFileAction,
    closeImagePreviewAction,
    doesShowImagePreviewAction,
    loadNoteAction,
    markSlotDeletedAction,
    moveImagePreviewAction,
    openImagePreviewAction,
    resetNoteImagesAction,
    selectImagePreviewSideAction,
    setGeneratedThumbnailAction,
    setSlotFileAction,
    undoSlotDeleteAction,
  } = noteImageActionsModule,
  createPendingImagePreviews = function createPendingImagePreviews(
    pendingImages: Readonly<Record<string, LockedFile | undefined>>,
  ): Record<string, string> {
    const nextPreviews: Record<string, string> = {};
    for (const slot of imageSlots) {
      const file = pendingImages[slot.key];
      if (file) {
        nextPreviews[slot.key] = URL.createObjectURL(file);
      }
    }
    return nextPreviews;
  },
  revokeImagePreviews = function revokeImagePreviews(
    imagePreviews: Readonly<Record<string, string>>,
  ): void {
    for (const url of Object.values(imagePreviews)) {
      URL.revokeObjectURL(url);
    }
  },
  createImagePreviewsCleanup = function createImagePreviewsCleanup(
    imagePreviews: Readonly<Record<string, string>>,
  ): () => void {
    return (): void => {
      revokeImagePreviews(imagePreviews);
    };
  },
  storedSlotPreview = function storedSlotPreview(
    currentImages: readonly DomainTypes.ImageRecord[],
    noteVersion: string,
    slot: ImageSlot,
  ): string {
    return (
      versionedImagePath(
        pickImage(currentImages, slot.type, slot.variant)?.localPath,
        noteVersion,
      ) ?? ""
    );
  },
  createSlotPreviewSource = function createSlotPreviewSource(
    options: SlotPreviewOptions,
  ): (slot: ImageSlot | undefined) => string {
    return (slot): string => {
      if (!slot || options.deletedSlots[slot.key] === true) {
        return "";
      }
      return (
        firstNonEmptyString(
          options.imagePreviews[slot.key],
          options.pendingScrapedImages[slot.key],
        ) ?? storedSlotPreview(options.currentImages, options.noteVersion, slot)
      );
    };
  },
  restoreImagePreviewFocus = function restoreImagePreviewFocus(
    triggerReference: ImageUiState["imagePreviewTriggerReference"],
  ): void {
    const { current: trigger } = triggerReference;
    Reflect.set(triggerReference, "current", undefined);
    if (trigger?.isConnected !== true) {
      return;
    }
    trigger.focus();
  },
  createPreviewSources = function createPreviewSources(
    imagePreviews: Readonly<Record<string, string>>,
    pendingScrapedImages: Readonly<Record<string, string | undefined>>,
    slotPreviewSource: (slot: ImageSlot | undefined) => string,
  ): ImagePreviewSources {
    return {
      imagePreviews,
      pendingScrapedImages,
      slotPreviewSrc: slotPreviewSource,
    };
  },
  createImageActionContext = function createImageActionContext(
    options: UseNoteImagesModelTypes["ImageResultOptions"],
  ): ImageActionContext {
    const { imageState, previewData, uiState } = options;
    return {
      imagePreviewTriggerRef: uiState.imagePreviewTriggerReference,
      previewData,
      setActivePasteSlot: uiState.setActivePasteSlot,
      setCurrentImages: imageState.setCurrentImages,
      setDeletedSlots: imageState.setDeletedSlots,
      setGeneratedThumbnails: imageState.setGeneratedThumbnails,
      setImagePreviewKey: uiState.setImagePreviewKey,
      setNoteVersion: imageState.setNoteVersion,
      setPendingImages: imageState.setPendingImages,
      setPendingScrapedImages: uiState.setPendingScrapedImages,
    };
  },
  createImageFileActions = function createImageFileActions(
    context: ImageActionContext,
  ): UseNoteImagesModelTypes["ImageFileActions"] {
    return {
      clearSlotFile: (slot): void => {
        clearSlotFileAction(slot, context);
      },
      markSlotDeleted: (slot): void => {
        markSlotDeletedAction(slot, context);
      },
      setSlotFile: (slot, file): void => {
        setSlotFileAction(slot, file, context);
      },
      undoSlotDelete: (slot): void => {
        undoSlotDeleteAction(slot, context);
      },
    };
  },
  createImageSlotActions = function createImageSlotActions(
    context: ImageActionContext,
  ): UseNoteImagesModelTypes["ImageSlotActions"] {
    return {
      clearScrapedImage: (slotKey): void => {
        clearScrapedImageAction(slotKey, context.setPendingScrapedImages);
      },
      setGeneratedThumbnail: (type, isChecked): void => {
        setGeneratedThumbnailAction(type, isChecked, context);
      },
      showImagePreview: (itemPosition): boolean =>
        doesShowImagePreviewAction(itemPosition, context),
    };
  },
  createImagePreviewActions = function createImagePreviewActions(
    context: ImageActionContext,
  ): UseNoteImagesModelTypes["ImagePreviewActions"] {
    return {
      closeImagePreview: (): void => {
        closeImagePreviewAction(context);
      },
      loadNote: (note): void => {
        loadNoteAction(note, context);
      },
      moveImagePreview: (offset): void => {
        moveImagePreviewAction(offset, context);
      },
      openImagePreview: (slot, trigger): void => {
        openImagePreviewAction(slot, trigger, context);
      },
    };
  },
  createImagePreviewSelectionActions =
    function createImagePreviewSelectionActions(
      context: ImageActionContext,
    ): UseNoteImagesModelTypes["ImagePreviewSelectionActions"] {
      return {
        reset: (): void => {
          resetNoteImagesAction(context);
        },
        selectImagePreviewSide: (type): void => {
          selectImagePreviewSideAction(type, context);
        },
      };
    },
  createImageSourceResult = function createImageSourceResult(
    options: UseNoteImagesModelTypes["ImageResultOptions"],
  ): UseNoteImagesModelTypes["ImageSourceResult"] {
    const { imageState, previewData, uiState } = options;
    return {
      activePasteSlot: uiState.activePasteSlot,
      canPageImagePreview: previewData.canPageImagePreview,
      currentImages: imageState.currentImages,
      deletedSlots: imageState.deletedSlots,
      generatedThumbnails: imageState.generatedThumbnails,
      imagePreviewIndex: previewData.imagePreviewIndex,
      imagePreviewItem: previewData.imagePreviewItem,
      imagePreviews: options.imagePreviews,
    };
  },
  createImageSurfaceResult = function createImageSurfaceResult(
    options: UseNoteImagesModelTypes["ImageResultOptions"],
  ): UseNoteImagesModelTypes["ImageSurfaceResult"] {
    const { imageState, previewData, uiState } = options;
    return {
      imagePreviewItems: previewData.imagePreviewItems,
      imagePreviewKey: uiState.imagePreviewKey,
      pendingImages: imageState.pendingImages,
      pendingScrapedImages: uiState.pendingScrapedImages,
      previewNoteLabel: previewData.previewNoteLabel,
      setActivePasteSlot: uiState.setActivePasteSlot,
      setPendingScrapedImages: uiState.setPendingScrapedImages,
      slotPreviewSrc: options.slotPreviewSource,
    };
  },
  createNoteImagesResult = function createNoteImagesResult(
    options: UseNoteImagesModelTypes["ImageResultOptions"],
  ): UseNoteImagesResult {
    const actionContext = createImageActionContext(options);
    return {
      ...createImageSourceResult(options),
      ...createImageSurfaceResult(options),
      ...createImageFileActions(actionContext),
      ...createImageSlotActions(actionContext),
      ...createImagePreviewActions(actionContext),
      ...createImagePreviewSelectionActions(actionContext),
    };
  },
  noteImagesHelpersModule = {
    buildImagePreviewData,
    createImagePreviewsCleanup,
    createNoteImagesResult,
    createPendingImagePreviews,
    createPreviewSources,
    createSlotPreviewSource,
    emptyGeneratedThumbnails,
    restoreImagePreviewFocus,
    revokeImagePreviews,
  };

export default noteImagesHelpersModule;
