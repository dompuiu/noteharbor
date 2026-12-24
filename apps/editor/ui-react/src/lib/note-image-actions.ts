import type { Dispatch, SetStateAction } from "react";
import type { ImageSlot, ThumbSide } from "./note-form";
import type DomainTypes from "../types/domain";
import type { ImageActionContext } from "./use-note-images-types";
import noteImagePreviewModule from "./note-image-preview";

const { emptyGeneratedThumbnails } = noteImagePreviewModule,
  clearScrapedImageAction = function clearScrapedImageAction(
    slotKey: string,
    setPendingScrapedImages: Dispatch<
      SetStateAction<Readonly<Record<string, string | undefined>>>
    >,
  ): void {
    setPendingScrapedImages((current) => {
      const scrapedImage = current[slotKey];

      if (scrapedImage === undefined || scrapedImage === "") {
        return current;
      }

      {
        const next = { ...current };
        Reflect.deleteProperty(next, slotKey);
        return next;
      }
    });
  },
  markSlotLive = function markSlotLive(
    slot: ImageSlot,
    context: ImageActionContext,
  ): void {
    context.setDeletedSlots((current) => ({ ...current, [slot.key]: false }));
  },
  resetGeneratedThumbnail = function resetGeneratedThumbnail(
    slot: ImageSlot,
    context: ImageActionContext,
  ): void {
    if (slot.variant === "thumbnail") {
      context.setGeneratedThumbnails((current) => {
        const returnValue = {
          ...current,
          [slot.type]: false,
        };
        return returnValue;
      });
    }
  },
  openImagePreviewAction = function openImagePreviewAction(
    slot: ImageSlot,
    trigger: LockedHTMLButtonElement,
    context: ImageActionContext,
  ): void {
    Reflect.set(context.imagePreviewTriggerRef, "current", trigger);
    context.setImagePreviewKey(slot.key);
  },
  doesShowImagePreviewAction = function doesShowImagePreviewAction(
    itemPosition: number,
    context: ImageActionContext,
  ): boolean {
    const item = context.previewData.imagePreviewItems.at(itemPosition);

    if (!item) {
      return false;
    }

    context.setImagePreviewKey(item.key);
    return true;
  },
  moveImagePreviewAction = function moveImagePreviewAction(
    offset: number,
    context: ImageActionContext,
  ): void {
    const items = context.previewData.imagePreviewItems;

    if (items.length === 0) {
      return;
    }

    {
      const next =
        items[
          (context.previewData.imagePreviewIndex + offset + items.length) %
            items.length
        ];

      context.setImagePreviewKey(next.key);
    }
  },
  selectImagePreviewSideAction = function selectImagePreviewSideAction(
    type: string,
    context: ImageActionContext,
  ): void {
    const item = context.previewData.imagePreviewItems.find(
      (candidate) => candidate.type === type,
    );

    if (item) {
      context.setImagePreviewKey(item.key);
    }
  },
  closeImagePreviewAction = function closeImagePreviewAction(
    context: ImageActionContext,
  ): void {
    context.setImagePreviewKey(undefined);
  },
  setSlotFileAction = function setSlotFileAction(
    slot: ImageSlot,
    file: LockedFile | undefined,
    context: ImageActionContext,
  ): void {
    if (!file || !file.type.startsWith("image/")) {
      return;
    }

    context.setPendingImages((current) => ({ ...current, [slot.key]: file }));
    markSlotLive(slot, context);
    clearScrapedImageAction(slot.key, context.setPendingScrapedImages);
    resetGeneratedThumbnail(slot, context);
    context.setActivePasteSlot(slot.key);
  },
  clearSlotFileAction = function clearSlotFileAction(
    slot: ImageSlot,
    context: ImageActionContext,
  ): void {
    context.setPendingImages((current) => {
      const nextImages = { ...current };
      Reflect.deleteProperty(nextImages, slot.key);
      return nextImages;
    });
  },
  markSlotDeletedAction = function markSlotDeletedAction(
    slot: ImageSlot,
    context: ImageActionContext,
  ): void {
    clearSlotFileAction(slot, context);
    clearScrapedImageAction(slot.key, context.setPendingScrapedImages);
    context.setDeletedSlots((current) => ({ ...current, [slot.key]: true }));
    resetGeneratedThumbnail(slot, context);
  },
  undoSlotDeleteAction = function undoSlotDeleteAction(
    slot: ImageSlot,
    context: ImageActionContext,
  ): void {
    context.setDeletedSlots((current) => ({ ...current, [slot.key]: false }));
  },
  setGeneratedThumbnailAction = function setGeneratedThumbnailAction(
    type: ThumbSide,
    isChecked: boolean,
    context: ImageActionContext,
  ): void {
    context.setGeneratedThumbnails((current) => {
      const returnValue = {
        ...current,
        [type]: isChecked,
      };
      return returnValue;
    });
  },
  loadNoteAction = function loadNoteAction(
    note: DomainTypes.Note,
    context: ImageActionContext,
  ): void {
    context.setCurrentImages(note.images);
    context.setNoteVersion(note.updated_at ?? "");
  },
  resetNoteImagesAction = function resetNoteImagesAction(
    context: ImageActionContext,
  ): void {
    context.setCurrentImages([]);
    context.setNoteVersion("");
    context.setPendingImages({});
    context.setDeletedSlots({});
    context.setGeneratedThumbnails(emptyGeneratedThumbnails());
    context.setActivePasteSlot(undefined);
    context.setImagePreviewKey(undefined);
    context.setPendingScrapedImages({});
  },
  noteImageActionsModule = {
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
  };

export default noteImageActionsModule;
