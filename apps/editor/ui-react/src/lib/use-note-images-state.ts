"use no memo";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ImagePreviewData } from "./use-note-images-types";
import type { ImageSlot } from "./note-form";
import type UseNoteImagesModelTypes from "./use-note-images-model-types";
import noteImagesHelpersModule from "./use-note-images-helpers";

type ImageState = UseNoteImagesModelTypes["ImageState"];
type ImageUiState = UseNoteImagesModelTypes["ImageUiState"];
type ImageResultOptions = UseNoteImagesModelTypes["ImageResultOptions"];
type ImageSources = UseNoteImagesModelTypes["ImageSources"];
type PreviewSourceArguments = UseNoteImagesModelTypes["PreviewSourceArguments"];

const {
    buildImagePreviewData,
    createImagePreviewsCleanup,
    createPendingImagePreviews,
    createPreviewSources,
    createSlotPreviewSource,
    emptyGeneratedThumbnails,
    restoreImagePreviewFocus,
  } = noteImagesHelpersModule,
  useImageDocumentState =
    function useImageDocumentState(): UseNoteImagesModelTypes["ImageDocumentState"] {
      const [currentImages, setCurrentImages] = useState<
          UseNoteImagesModelTypes["ImageRecordList"]
        >([]),
        [noteVersion, setNoteVersion] = useState(""),
        [pendingImages, setPendingImages] = useState<
          UseNoteImagesModelTypes["PendingImageMap"]
        >({});
      return {
        currentImages,
        noteVersion,
        pendingImages,
        setCurrentImages,
        setNoteVersion,
        setPendingImages,
      };
    },
  useImageSlotState =
    function useImageSlotState(): UseNoteImagesModelTypes["ImageSlotState"] {
      const [deletedSlots, setDeletedSlots] = useState<
          UseNoteImagesModelTypes["DeletedSlotMap"]
        >({}),
        [generatedThumbnails, setGeneratedThumbnails] = useState<
          UseNoteImagesModelTypes["ThumbnailMap"]
        >(emptyGeneratedThumbnails);
      return {
        deletedSlots,
        generatedThumbnails,
        setDeletedSlots,
        setGeneratedThumbnails,
      };
    },
  useImageState = function useImageState(): ImageState {
    return { ...useImageDocumentState(), ...useImageSlotState() };
  },
  useImageUiState = function useImageUiState(): ImageUiState {
    const [activePasteSlot, setActivePasteSlot] =
        useState<UseNoteImagesModelTypes["ActivePasteSlotState"]>(),
      [imagePreviewKey, setImagePreviewKey] = useState<string | undefined>(),
      [pendingScrapedImages, setPendingScrapedImages] = useState<
        UseNoteImagesModelTypes["ScrapedImageMap"]
      >({}),
      imagePreviewTriggerReference = useRef<HTMLButtonElement | undefined>(
        undefined,
      );
    return {
      activePasteSlot,
      imagePreviewKey,
      imagePreviewTriggerReference,
      pendingScrapedImages,
      setActivePasteSlot,
      setImagePreviewKey,
      setPendingScrapedImages,
    };
  },
  usePendingImagePreviews = function usePendingImagePreviews(
    pendingImages: Readonly<Record<string, LockedFile | undefined>>,
  ): Record<string, string> {
    const imagePreviews = useMemo<Record<string, string>>(
      () => createPendingImagePreviews(pendingImages),
      [pendingImages],
    );
    useEffect(
      (): (() => void) => createImagePreviewsCleanup(imagePreviews),
      [imagePreviews],
    );
    return imagePreviews;
  },
  useImagePreviewGuard = function useImagePreviewGuard(
    uiState: ImageUiState,
    previewData: ImagePreviewData,
  ): void {
    const {
      imagePreviewKey,
      imagePreviewTriggerReference,
      setImagePreviewKey,
    } = uiState;
    if (imagePreviewKey !== undefined && previewData.imagePreviewIndex === -1) {
      setImagePreviewKey(undefined);
    }
    useEffect((): void => {
      if (imagePreviewKey !== undefined) {
        return;
      }
      restoreImagePreviewFocus(imagePreviewTriggerReference);
    }, [imagePreviewKey, imagePreviewTriggerReference]);
  },
  createSlotPreviewSourceForStates = function createSlotPreviewSourceForStates(
    imageState: ImageState,
    uiState: ImageUiState,
    imagePreviews: Readonly<Record<string, string>>,
  ): (slot: ImageSlot | undefined) => string {
    return createSlotPreviewSource({
      currentImages: imageState.currentImages,
      deletedSlots: imageState.deletedSlots,
      imagePreviews,
      noteVersion: imageState.noteVersion,
      pendingScrapedImages: uiState.pendingScrapedImages,
    });
  },
  createPreviewDataForStates = function createPreviewDataForStates(
    denomination: string,
    uiState: ImageUiState,
    sources: PreviewSourceArguments,
  ): ImagePreviewData {
    return buildImagePreviewData(
      denomination,
      uiState.imagePreviewKey,
      createPreviewSources(
        sources.imagePreviews,
        uiState.pendingScrapedImages,
        sources.slotPreviewSource,
      ),
    );
  },
  useNoteImageSources = function useNoteImageSources(
    denomination: string,
    imageState: ImageState,
    uiState: ImageUiState,
  ): ImageSources {
    const imagePreviews = usePendingImagePreviews(imageState.pendingImages),
      slotPreviewSource = createSlotPreviewSourceForStates(
        imageState,
        uiState,
        imagePreviews,
      ),
      previewData = createPreviewDataForStates(denomination, uiState, {
        imagePreviews,
        slotPreviewSource,
      });
    useImagePreviewGuard(uiState, previewData);
    return { imagePreviews, previewData, slotPreviewSource };
  },
  useNoteImagesModel = function useNoteImagesModel(
    denomination: string,
  ): ImageResultOptions {
    const imageState = useImageState(),
      uiState = useImageUiState(),
      { imagePreviews, previewData, slotPreviewSource } = useNoteImageSources(
        denomination,
        imageState,
        uiState,
      );
    return {
      imagePreviews,
      imageState,
      previewData,
      slotPreviewSource,
      uiState,
    };
  },
  noteImagesStateModule = {
    useNoteImagesModel,
  };

export default noteImagesStateModule;
