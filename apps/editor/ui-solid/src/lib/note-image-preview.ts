/* oxlint-disable eslint/max-lines-per-function, import/no-named-export, unicorn-js/consistent-arrow-return-style -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import noteFormModule, { type ImageSlot, type ThumbSide } from "./note-form";

type PreviewImageRecord = Readonly<Record<string, string>>;
type ImageSlotType = ImageSlot["type"];

interface ImagePreviewSources {
  readonly imagePreviews: PreviewImageRecord;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
  readonly slotPreviewSrc: (slot: ImageSlot | undefined) => string;
}

interface ImagePreviewItem {
  readonly alt: string;
  readonly key: string;
  readonly src: string;
  readonly thumb: string;
  readonly type: ImageSlotType;
}

interface ImagePreviewData {
  readonly canPageImagePreview: boolean;
  readonly imagePreviewIndex: number;
  readonly imagePreviewItem: ImagePreviewItem | undefined;
  readonly imagePreviewItems: readonly ImagePreviewItem[];
  readonly previewNoteLabel: string;
}

const { imageSlots, pickSlot } = noteFormModule,
  firstNonEmptyStringSolid = function firstNonEmptyStringSolid(
    firstSolid: string | undefined,
    secondSolid: string | undefined,
  ): string | undefined {
    if (firstSolid !== undefined && firstSolid !== "") {
      return firstSolid;
    }
    if (secondSolid !== undefined && secondSolid !== "") {
      return secondSolid;
    }
    return undefined;
  },
  emptyGeneratedThumbnailsSolid =
    function emptyGeneratedThumbnailsSolid(): Record<ThumbSide, boolean> {
      return { back: false, front: false };
    },
  previewAltTextSolid = function previewAltTextSolid(
    typeSolid: ImageSlot["type"],
  ): string {
    if (typeSolid === "front") {
      return "Front";
    }
    return "Back";
  },
  thumbValueForSlotSolid = function thumbValueForSlotSolid(
    sourcesSolid: ImagePreviewSources,
    slotSolid: ImageSlot,
    isPendingFullSolid: boolean,
  ): string {
    if (isPendingFullSolid) {
      return "";
    }
    const thumbSlotSolid = pickSlot(imageSlots, slotSolid.type, "thumbnail");
    return sourcesSolid.slotPreviewSrc(thumbSlotSolid);
  },
  previewItemForSlotSolid = function previewItemForSlotSolid(
    slotSolid: ImageSlot,
    sourcesSolid: ImagePreviewSources,
    previewNoteLabelSolid: string,
  ): ImagePreviewItem {
    const sourceSolid = sourcesSolid.slotPreviewSrc(slotSolid),
      fullPreviewSolid = sourcesSolid.imagePreviews[slotSolid.key],
      scrapedFullPreviewSolid =
        sourcesSolid.pendingScrapedImages[slotSolid.key],
      isPendingFullSolid = Boolean(fullPreviewSolid || scrapedFullPreviewSolid),
      altTextSolid = previewAltTextSolid(slotSolid.type),
      thumbValueSolid = thumbValueForSlotSolid(
        sourcesSolid,
        slotSolid,
        isPendingFullSolid,
      );
    return {
      alt: `${previewNoteLabelSolid}, ${altTextSolid}`,
      key: slotSolid.key,
      src: sourceSolid,
      thumb: thumbValueSolid || sourceSolid,
      type: slotSolid.type,
    };
  },
  createPreviewDataSolid = function createPreviewDataSolid(
    imagePreviewItemsSolid: readonly ImagePreviewItem[],
    imagePreviewKeySolid: string | undefined,
    previewNoteLabelSolid: string,
  ): ImagePreviewData {
    const imagePreviewIndexSolid = imagePreviewItemsSolid.findIndex(
        (itemSolid) => itemSolid.key === imagePreviewKeySolid,
      ),
      imagePreviewItemSolid = imagePreviewItemsSolid[imagePreviewIndexSolid];

    return {
      canPageImagePreview: imagePreviewItemsSolid.length > 1,
      imagePreviewIndex: imagePreviewIndexSolid,
      imagePreviewItem: imagePreviewItemSolid,
      imagePreviewItems: imagePreviewItemsSolid,
      previewNoteLabel: previewNoteLabelSolid,
    };
  },
  buildImagePreviewDataSolid = function buildImagePreviewDataSolid(
    denominationSolid: string,
    imagePreviewKeySolid: string | undefined,
    sourcesSolid: ImagePreviewSources,
  ): ImagePreviewData {
    const previewNoteLabelSolid = denominationSolid.trim() || "Untitled note",
      imagePreviewItemsSolid = imageSlots
        .filter((slotSolid) => slotSolid.variant === "full")
        .map((slotSolid) =>
          previewItemForSlotSolid(
            slotSolid,
            sourcesSolid,
            previewNoteLabelSolid,
          ),
        )
        .filter((itemSolid) => itemSolid.src);

    return createPreviewDataSolid(
      imagePreviewItemsSolid,
      imagePreviewKeySolid,
      previewNoteLabelSolid,
    );
  },
  noteImagePreviewModuleSolid = {
    buildImagePreviewData: buildImagePreviewDataSolid,
    emptyGeneratedThumbnails: emptyGeneratedThumbnailsSolid,
    firstNonEmptyString: firstNonEmptyStringSolid,
  };

export type { ImagePreviewData, ImagePreviewItem };
export default noteImagePreviewModuleSolid;
