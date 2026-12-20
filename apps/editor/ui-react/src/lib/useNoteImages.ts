import { useEffect, useMemo, useRef, useState } from "react";
import { imageSlots, pickImage, pickSlot } from "./noteForm";
import type { ImageSlot, ThumbSide } from "./noteForm";
import { versionedImagePath } from "./tableCells";
import type { ImageRecord, Note } from "../types/domain";

interface UseNoteImagesOptions {
  denomination: string;
}

let emptyGeneratedThumbnails = function emptyGeneratedThumbnails(): Record<
  ThumbSide,
  boolean
> {
  return { back: false, front: false };
};

export const useNoteImages = function useNoteImages({
  denomination,
}: UseNoteImagesOptions) {
  const [currentImages, setCurrentImages] = useState<ImageRecord[]>([]),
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
    [activePasteSlot, setActivePasteSlot] = useState<string | null>(null),
    // The slot whose full scan the Image popover has open, or null. The popover
    // Is the editor's read-only way to inspect an image: it never writes, so the
    // Slot preview underneath stays the place edits are made.
    [imagePreviewKey, setImagePreviewKey] = useState<string | null>(null),
    [pendingScrapedImages, setPendingScrapedImages] = useState<
      Record<string, string | null | undefined>
    >({}),
    imagePreviewTriggerRef = useRef<HTMLButtonElement | null>(null),
    imagePreviews = useMemo<Record<string, string>>(() => {
      const nextPreviews: Record<string, string> = {};

      imageSlots.forEach((slot) => {
        const file = pendingImages[slot.key];
        if (file) {
          nextPreviews[slot.key] = URL.createObjectURL(file);
        }
      });

      return nextPreviews;
    }, [pendingImages]);

  useEffect(
    () => () => {
      Object.values(imagePreviews).forEach((url) => URL.revokeObjectURL(url));
    },
    [imagePreviews],
  );

  // What a slot currently paints: a pending file, a scraped image, or the
  // Stored scan. An empty string means there is nothing to show (the slot is
  // Empty or marked for deletion), which is the same test the card applies.
  let slotPreviewSrc = function slotPreviewSrc(slot: ImageSlot | null): string {
    if (!slot || deletedSlots[slot.key]) {
      return "";
    }

    return (
      imagePreviews[slot.key] ||
      pendingScrapedImages[slot.key] ||
      (versionedImagePath(
        pickImage(currentImages, slot.type, slot.variant)?.localPath,
        noteVersion,
      ) ??
        "")
    );
  };

  // The Image popover pages are the note's two full scans — the same domain
  // Its Front | Back toggle and "Image n of m" counter name in the slideshow.
  // A thumbnail is derived convenience, not a scan to inspect at 1:1, so it
  // Gets no page.
  {
    const previewNoteLabel = denomination.trim() || "Untitled note",
      imagePreviewItems = imageSlots
        .filter((slot) => slot.variant === "full")
        .map((slot) => {
          const src = slotPreviewSrc(slot),
            pendingFull = Boolean(
              imagePreviews[slot.key] || pendingScrapedImages[slot.key],
            ),
            thumbSlot = pickSlot(imageSlots, slot.type, "thumbnail");

          return {
            alt: `${previewNoteLabel}, ${slot.type === "front" ? "Front" : "Back"}`,
            key: slot.key,
            src,
            // A pending upload has no stored thumbnail yet; painting the note's
            // Old one while the new file loads would show a different scan.
            thumb: (pendingFull ? "" : slotPreviewSrc(thumbSlot)) || src,
            type: slot.type,
          };
        })
        .filter((item) => item.src),
      imagePreviewIndex = imagePreviewItems.findIndex(
        (item) => item.key === imagePreviewKey,
      ),
      imagePreviewItem =
        imagePreviewIndex !== -1 ? imagePreviewItems[imagePreviewIndex] : null,
      canPageImagePreview = imagePreviewItems.length > 1;

    // A slot edit can remove the image the popover was showing; the key then
    // Names no page. The layer is gone, so its guard on the editor's shortcuts
    // Must go with it.
    if (imagePreviewKey != null && imagePreviewIndex === -1) {
      setImagePreviewKey(null);
    }

    // Closing the popover hands focus back to the View action that opened it,
    // So keyboard work continues where it left off instead of dropping to the
    // Page.
    useEffect(() => {
      if (imagePreviewKey != null) {
        return;
      }

      const trigger = imagePreviewTriggerRef.current;
      imagePreviewTriggerRef.current = null;

      if (!trigger?.isConnected) {
        return;
      }

      trigger.focus();
    }, [imagePreviewKey]);

    let clearScrapedImage = function clearScrapedImage(slotKey: string): void {
        setPendingScrapedImages((current) => {
          if (!current[slotKey]) {
            return current;
          }
          const next = { ...current };
          delete next[slotKey];
          return next;
        });
      },
      // The Image popover only reads the slots, so opening it never touches the
      // Draft; its trigger is kept so closing can hand focus back.
      openImagePreview = function openImagePreview(
        slot: ImageSlot,
        trigger: HTMLButtonElement,
      ): void {
        imagePreviewTriggerRef.current = trigger;
        setImagePreviewKey(slot.key);
      },
      // The popover speaks in one-based positions ("image 2 of 2"); the items
      // Array is zero-based, and this is the single place the two meet.
      showImagePreview = function showImagePreview(
        itemPosition: number,
      ): boolean {
        const item = imagePreviewItems.at(itemPosition);

        if (!item) {
          return false;
        }

        setImagePreviewKey(item.key);
        return true;
      },
      // Paging wraps, so the two scans keep both arrows live; a note with one
      // Scan disables them, exactly like a slideshow with one note.
      moveImagePreview = function moveImagePreview(offset: number): void {
        if (imagePreviewItems.length === 0) {
          return;
        }

        const next =
          imagePreviewItems[
            (imagePreviewIndex + offset + imagePreviewItems.length) %
              imagePreviewItems.length
          ];

        setImagePreviewKey(next.key);
      },
      selectImagePreviewSide = function selectImagePreviewSide(
        type: string,
      ): void {
        const item = imagePreviewItems.find(
          (candidate) => candidate.type === type,
        );

        if (item) {
          setImagePreviewKey(item.key);
        }
      },
      closeImagePreview = function closeImagePreview(): void {
        setImagePreviewKey(null);
      },
      setSlotFile = function setSlotFile(
        slot: ImageSlot,
        file: File | null | undefined,
      ): void {
        if (!file || !file.type.startsWith("image/")) {
          return;
        }

        setPendingImages((current) => ({ ...current, [slot.key]: file }));
        setDeletedSlots((current) => ({ ...current, [slot.key]: false }));
        clearScrapedImage(slot.key);
        if (slot.variant === "thumbnail") {
          setGeneratedThumbnails((current) => ({
            ...current,
            [slot.type]: false,
          }));
        }
        setActivePasteSlot(slot.key);
      },
      clearSlotFile = function clearSlotFile(slot: ImageSlot): void {
        setPendingImages((current) => {
          const nextImages = { ...current };
          delete nextImages[slot.key];
          return nextImages;
        });
      },
      markSlotDeleted = function markSlotDeleted(slot: ImageSlot): void {
        clearSlotFile(slot);
        clearScrapedImage(slot.key);
        setDeletedSlots((current) => ({ ...current, [slot.key]: true }));
        if (slot.variant === "thumbnail") {
          setGeneratedThumbnails((current) => ({
            ...current,
            [slot.type]: false,
          }));
        }
      },
      undoSlotDelete = function undoSlotDelete(slot: ImageSlot): void {
        setDeletedSlots((current) => ({ ...current, [slot.key]: false }));
      },
      setGeneratedThumbnail = function setGeneratedThumbnail(
        type: ThumbSide,
        checked: boolean,
      ): void {
        setGeneratedThumbnails((current) => ({
          ...current,
          [type]: checked,
        }));
      },
      loadNote = function loadNote(note: Note): void {
        setCurrentImages(note.images);
        setNoteVersion(note.updated_at ?? "");
      },
      reset = function reset(): void {
        setCurrentImages([]);
        setNoteVersion("");
        setPendingImages({});
        setDeletedSlots({});
        setGeneratedThumbnails(emptyGeneratedThumbnails());
        setActivePasteSlot(null);
        setImagePreviewKey(null);
        setPendingScrapedImages({});
      };

    return {
      activePasteSlot,
      canPageImagePreview,
      clearScrapedImage,
      clearSlotFile,
      closeImagePreview,
      currentImages,
      deletedSlots,
      generatedThumbnails,
      imagePreviewIndex,
      imagePreviewItem,
      imagePreviewItems,
      imagePreviewKey,
      imagePreviews,
      loadNote,
      markSlotDeleted,
      moveImagePreview,
      openImagePreview,
      pendingImages,
      pendingScrapedImages,
      previewNoteLabel,
      reset,
      selectImagePreviewSide,
      setActivePasteSlot,
      setGeneratedThumbnail,
      setPendingScrapedImages,
      setSlotFile,
      showImagePreview,
      slotPreviewSrc,
      undoSlotDelete,
    };
  }
};

export type NoteImagesController = ReturnType<typeof useNoteImages>;
