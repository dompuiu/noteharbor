import type { Dispatch, SetStateAction } from "react";
import type { ImageSlot, ThumbSide } from "./note-form";
import type DomainTypes from "../types/domain";

interface UseNoteImagesOptions {
  readonly denomination: string;
}

interface ImagePreviewSources {
  readonly imagePreviews: Readonly<Record<string, string>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
  readonly slotPreviewSrc: (slot: ImageSlot | undefined) => string;
}

interface ImagePreviewItem {
  readonly alt: string;
  readonly key: string;
  readonly src: string;
  readonly thumb: string;
  readonly type: ImageSlot["type"];
}

interface ImagePreviewData {
  readonly canPageImagePreview: boolean;
  readonly imagePreviewIndex: number;
  readonly imagePreviewItem: ImagePreviewItem | undefined;
  readonly imagePreviewItems: readonly ImagePreviewItem[];
  readonly previewNoteLabel: string;
}

interface ImageActionContext {
  readonly imagePreviewTriggerRef: LockedReferenceObject<
    LockedHTMLButtonElement | undefined
  >;
  readonly previewData: ImagePreviewData;
  readonly setActivePasteSlot: Dispatch<SetStateAction<string | undefined>>;
  readonly setCurrentImages: Dispatch<
    SetStateAction<readonly DomainTypes.ImageRecord[]>
  >;
  readonly setDeletedSlots: Dispatch<
    SetStateAction<Readonly<Record<string, boolean | undefined>>>
  >;
  readonly setGeneratedThumbnails: Dispatch<
    SetStateAction<Readonly<Record<ThumbSide, boolean>>>
  >;
  readonly setImagePreviewKey: Dispatch<SetStateAction<string | undefined>>;
  readonly setNoteVersion: Dispatch<SetStateAction<string>>;
  readonly setPendingImages: Dispatch<
    SetStateAction<Readonly<Record<string, LockedFile | undefined>>>
  >;
  readonly setPendingScrapedImages: Dispatch<
    SetStateAction<Readonly<Record<string, string | undefined>>>
  >;
}

interface UseNoteImagesResult {
  readonly activePasteSlot: string | undefined;
  readonly canPageImagePreview: boolean;
  readonly clearScrapedImage: (slotKey: string) => void;
  readonly clearSlotFile: (slot: ImageSlot) => void;
  readonly closeImagePreview: () => void;
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Record<string, boolean | undefined>;
  readonly generatedThumbnails: Record<ThumbSide, boolean>;
  readonly imagePreviewIndex: number;
  readonly imagePreviewItem: ImagePreviewItem | undefined;
  readonly imagePreviewItems: readonly ImagePreviewItem[];
  readonly imagePreviewKey: string | undefined;
  readonly imagePreviews: Record<string, string>;
  readonly loadNote: (note: DomainTypes.Note) => void;
  readonly markSlotDeleted: (slot: ImageSlot) => void;
  readonly moveImagePreview: (offset: number) => void;
  readonly openImagePreview: (
    slot: ImageSlot,
    trigger: LockedHTMLButtonElement,
  ) => void;
  readonly pendingImages: Record<string, File | undefined>;
  readonly pendingScrapedImages: Record<string, string | undefined>;
  readonly previewNoteLabel: string;
  readonly reset: () => void;
  readonly selectImagePreviewSide: (type: string) => void;
  readonly setActivePasteSlot: Dispatch<SetStateAction<string | undefined>>;
  readonly setGeneratedThumbnail: (type: ThumbSide, isChecked: boolean) => void;
  readonly setPendingScrapedImages: Dispatch<
    SetStateAction<Record<string, string | undefined>>
  >;
  readonly setSlotFile: (slot: ImageSlot, file: LockedFile | undefined) => void;
  readonly showImagePreview: (itemPosition: number) => boolean;
  readonly slotPreviewSrc: (slot: ImageSlot | undefined) => string;
  readonly undoSlotDelete: (slot: ImageSlot) => void;
}

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  ImageActionContext,
  ImagePreviewData,
  ImagePreviewItem,
  ImagePreviewSources,
  UseNoteImagesOptions,
  UseNoteImagesResult,
};
