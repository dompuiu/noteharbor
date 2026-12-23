import type {
  ImageActionContext,
  ImagePreviewSources,
  UseNoteImagesOptions,
  UseNoteImagesResult,
} from "./use-note-images-types";
import noteFormModule, { type ImageSlot, type ThumbSide } from "./note-form";
import { useEffect, useMemo, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import noteImageActionsModule from "./note-image-actions";
import noteImagePreviewModule from "./note-image-preview";
import tableCellsModule from "./table-cells";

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
  useNoteImages = function useNoteImages({
    denomination,
  }: UseNoteImagesOptions): UseNoteImagesResult {
    const [currentImages, setCurrentImages] = useState<
        readonly DomainTypes.ImageRecord[]
      >([]),
      [noteVersion, setNoteVersion] = useState(""),
      [pendingImages, setPendingImages] = useState<
        Record<string, File | undefined>
      >({}),
      [deletedSlots, setDeletedSlots] = useState<
        Record<string, boolean | undefined>
      >({}),
      [generatedThumbnails, setGeneratedThumbnails] = useState<
        Record<ThumbSide, boolean>
      >(emptyGeneratedThumbnails),
      [activePasteSlot, setActivePasteSlot] = useState<string | undefined>(),
      // The slot whose full scan the Image popover has open, or undefined. The popover
      // Is the editor's read-only way to inspect an image: it never writes, so the
      // Slot preview underneath stays the place edits are made.
      [imagePreviewKey, setImagePreviewKey] = useState<string | undefined>(),
      [pendingScrapedImages, setPendingScrapedImages] = useState<
        Record<string, string | undefined>
      >({}),
      imagePreviewTriggerReference = useRef<HTMLButtonElement | undefined>(
        undefined,
      ),
      imagePreviews = useMemo<Record<string, string>>(() => {
        const nextPreviews: Record<string, string> = {};

        for (const slot of imageSlots) {
          const file = pendingImages[slot.key];
          if (file) {
            nextPreviews[slot.key] = URL.createObjectURL(file);
          }
        }

        return nextPreviews;
      }, [pendingImages]);

    useEffect(() => {
      const returnValue = (): void => {
        for (const url of Object.values(imagePreviews)) {
          URL.revokeObjectURL(url);
        }
      };
      return returnValue;
    }, [imagePreviews]);

    // What a slot currently paints: a pending file, a scraped image, or the
    // Stored scan. An empty string means there is nothing to show (the slot is
    // Empty or marked for deletion), which is the same test the card applies.
    {
      const slotPreviewSource = function slotPreviewSource(
        slot: ImageSlot | undefined,
      ): string {
        if (!slot) {
          return "";
        }
        const isDeleted = deletedSlots[slot.key];
        if (isDeleted === true) {
          return "";
        }

        return (
          firstNonEmptyString(
            imagePreviews[slot.key],
            pendingScrapedImages[slot.key],
          ) ??
          versionedImagePath(
            pickImage(currentImages, slot.type, slot.variant)?.localPath,
            noteVersion,
          ) ??
          ""
        );
      };

      {
        const previewSources: ImagePreviewSources = {
            imagePreviews,
            pendingScrapedImages,
            slotPreviewSrc: slotPreviewSource,
          },
          previewData = buildImagePreviewData(
            denomination,
            imagePreviewKey,
            previewSources,
          ),
          actionContext: ImageActionContext = {
            imagePreviewTriggerRef: imagePreviewTriggerReference,
            previewData,
            setActivePasteSlot,
            setCurrentImages,
            setDeletedSlots,
            setGeneratedThumbnails,
            setImagePreviewKey,
            setNoteVersion,
            setPendingImages,
            setPendingScrapedImages,
          };
        // A slot edit can remove the image the popover was showing; the key then
        // Names no page. The layer is gone, so its guard on the editor's shortcuts
        // Must go with it.
        if (
          imagePreviewKey !== undefined &&
          previewData.imagePreviewIndex === -1
        ) {
          setImagePreviewKey(undefined);
        }

        // Closing the popover hands focus back to the View action that opened it,
        // So keyboard work continues where it left off instead of dropping to the
        // Page.
        useEffect(() => {
          if (imagePreviewKey !== undefined) {
            return;
          }

          const trigger = imagePreviewTriggerReference.current;
          imagePreviewTriggerReference.current = undefined;

          if (trigger?.isConnected !== true) {
            return;
          }

          trigger.focus();
        }, [imagePreviewKey]);

        return {
          activePasteSlot,
          canPageImagePreview: previewData.canPageImagePreview,
          clearScrapedImage: (slotKey: string): void => {
            clearScrapedImageAction(
              slotKey,
              actionContext.setPendingScrapedImages,
            );
          },
          clearSlotFile: (slot: ImageSlot): void => {
            clearSlotFileAction(slot, actionContext);
          },
          closeImagePreview: (): void => {
            closeImagePreviewAction(actionContext);
          },
          currentImages,
          deletedSlots,
          generatedThumbnails,
          imagePreviewIndex: previewData.imagePreviewIndex,
          imagePreviewItem: previewData.imagePreviewItem,
          imagePreviewItems: previewData.imagePreviewItems,
          imagePreviewKey,
          imagePreviews,
          loadNote: (note: DomainTypes.Note): void => {
            loadNoteAction(note, actionContext);
          },
          markSlotDeleted: (slot: ImageSlot): void => {
            markSlotDeletedAction(slot, actionContext);
          },
          moveImagePreview: (offset: number): void => {
            moveImagePreviewAction(offset, actionContext);
          },
          openImagePreview: (
            slot: ImageSlot,
            trigger: LockedHTMLButtonElement,
          ): void => {
            openImagePreviewAction(slot, trigger, actionContext);
          },
          pendingImages,
          pendingScrapedImages,
          previewNoteLabel: previewData.previewNoteLabel,
          reset: (): void => {
            resetNoteImagesAction(actionContext);
          },
          selectImagePreviewSide: (type: string): void => {
            selectImagePreviewSideAction(type, actionContext);
          },
          setActivePasteSlot,
          setGeneratedThumbnail: (
            type: ThumbSide,
            isChecked: boolean,
          ): void => {
            setGeneratedThumbnailAction(type, isChecked, actionContext);
          },
          setPendingScrapedImages,
          setSlotFile: (
            slot: ImageSlot,
            file: LockedFile | undefined,
          ): void => {
            setSlotFileAction(slot, file, actionContext);
          },
          showImagePreview: (itemPosition: number): boolean =>
            doesShowImagePreviewAction(itemPosition, actionContext),
          slotPreviewSrc: slotPreviewSource,
          undoSlotDelete: (slot: ImageSlot): void => {
            undoSlotDeleteAction(slot, actionContext);
          },
        };
      }
    }
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.

export default useNoteImages;
