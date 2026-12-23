import type {
  ImagePreviewData,
  ImagePreviewItem,
  ImagePreviewSources,
} from "./use-note-images-types";
import noteFormModule, { type ImageSlot, type ThumbSide } from "./note-form";

const { imageSlots, pickSlot } = noteFormModule,
  firstNonEmptyString = function firstNonEmptyString(
    first: string | undefined,
    second: string | undefined,
  ): string | undefined {
    if (first !== undefined && first !== "") {
      return first;
    }
    if (second !== undefined && second !== "") {
      return second;
    }
    return undefined;
  },
  emptyGeneratedThumbnails = function emptyGeneratedThumbnails(): Record<
    ThumbSide,
    boolean
  > {
    return { back: false, front: false };
  },
  previewAltText = function previewAltText(type: ImageSlot["type"]): string {
    if (type === "front") {
      return "Front";
    }
    return "Back";
  },
  previewItemForSlot = function previewItemForSlot(
    slot: ImageSlot,
    sources: ImagePreviewSources,
    previewNoteLabel: string,
  ): ImagePreviewItem {
    const source = sources.slotPreviewSrc(slot),
      fullPreview = sources.imagePreviews[slot.key],
      scrapedFullPreview = sources.pendingScrapedImages[slot.key],
      pendingFull = Boolean(fullPreview || scrapedFullPreview),
      thumbSlot = pickSlot(imageSlots, slot.type, "thumbnail"),
      altText = previewAltText(slot.type);
    let thumbValue = "";
    if (!pendingFull) {
      thumbValue = sources.slotPreviewSrc(thumbSlot);
    }
    return {
      alt: `${previewNoteLabel}, ${altText}`,
      key: slot.key,
      src: source,
      // A pending upload has no stored thumbnail yet; painting the note's
      // Old one while the new file loads would show a different scan.
      thumb: thumbValue || source,
      type: slot.type,
    };
  },
  buildImagePreviewData = function buildImagePreviewData(
    denomination: string,
    imagePreviewKey: string | undefined,
    sources: ImagePreviewSources,
  ): ImagePreviewData {
    // The Image popover pages are the note's two full scans — the same domain
    // Its Front | Back toggle and "Image n of m" counter name in the slideshow.
    // A thumbnail is derived convenience, not a scan to inspect at 1:1, so it
    // Gets no page.
    const previewNoteLabel = denomination.trim() || "Untitled note",
      imagePreviewItems = imageSlots
        .filter((slot) => slot.variant === "full")
        .map((slot) => previewItemForSlot(slot, sources, previewNoteLabel))
        .filter((item) => item.src),
      imagePreviewIndex = imagePreviewItems.findIndex(
        (item) => item.key === imagePreviewKey,
      ),
      imagePreviewItem = imagePreviewItems[imagePreviewIndex];

    return {
      canPageImagePreview: imagePreviewItems.length > 1,
      imagePreviewIndex,
      imagePreviewItem,
      imagePreviewItems,
      previewNoteLabel,
    };
  },
  noteImagePreviewModule = {
    buildImagePreviewData,
    emptyGeneratedThumbnails,
    firstNonEmptyString,
  };

export default noteImagePreviewModule;
