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
  thumbValueForSlot = function thumbValueForSlot(
    sources: ImagePreviewSources,
    slot: ImageSlot,
    isPendingFull: boolean,
  ): string {
    if (isPendingFull) {
      return "";
    }
    const thumbSlot = pickSlot(imageSlots, slot.type, "thumbnail");
    return sources.slotPreviewSrc(thumbSlot);
  },
  // A pending upload has no stored thumbnail yet; painting the note's old one
  // While the new file loads would show a different scan.
  previewItemForSlot = function previewItemForSlot(
    slot: ImageSlot,
    sources: ImagePreviewSources,
    previewNoteLabel: string,
  ): ImagePreviewItem {
    const source = sources.slotPreviewSrc(slot),
      fullPreview = sources.imagePreviews[slot.key],
      scrapedFullPreview = sources.pendingScrapedImages[slot.key],
      isPendingFull = Boolean(fullPreview || scrapedFullPreview),
      altText = previewAltText(slot.type),
      thumbValue = thumbValueForSlot(sources, slot, isPendingFull);
    return {
      alt: `${previewNoteLabel}, ${altText}`,
      key: slot.key,
      src: source,
      thumb: thumbValue || source,
      type: slot.type,
    };
  },
  createPreviewData = function createPreviewData(
    imagePreviewItems: readonly ImagePreviewItem[],
    imagePreviewKey: string | undefined,
    previewNoteLabel: string,
  ): ImagePreviewData {
    const imagePreviewIndex = imagePreviewItems.findIndex(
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
  // The Image popover pages are the note's two full scans — the same domain
  // Its Front | Back toggle and "Image n of m" counter name in the slideshow.
  // A thumbnail is derived convenience, not a scan to inspect at 1:1, so it
  // Gets no page.
  buildImagePreviewData = function buildImagePreviewData(
    denomination: string,
    imagePreviewKey: string | undefined,
    sources: ImagePreviewSources,
  ): ImagePreviewData {
    const previewNoteLabel = denomination.trim() || "Untitled note",
      imagePreviewItems = imageSlots
        .filter((slot) => slot.variant === "full")
        .map((slot) => previewItemForSlot(slot, sources, previewNoteLabel))
        .filter((item) => item.src);

    return createPreviewData(
      imagePreviewItems,
      imagePreviewKey,
      previewNoteLabel,
    );
  },
  noteImagePreviewModule = {
    buildImagePreviewData,
    emptyGeneratedThumbnails,
    firstNonEmptyString,
  };

export default noteImagePreviewModule;
