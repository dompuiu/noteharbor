import type { Dispatch, SetStateAction } from "react";
import type {
  ImagePreviewData,
  ImagePreviewSources,
  UseNoteImagesResult,
} from "./use-note-images-types";
import type { ImageSlot, ThumbSide } from "./note-form";
import type DomainTypes from "../types/domain";

type ImageRecordList = readonly DomainTypes.ImageRecord[];
type PendingImageMap = Record<string, File | undefined>;
type DeletedSlotMap = Record<string, boolean | undefined>;
type ThumbnailMap = Record<ThumbSide, boolean>;
type ActivePasteSlotState = string | undefined;
type ScrapedImageMap = Record<string, string | undefined>;

interface PreviewSourceArguments {
  readonly imagePreviews: Readonly<Record<string, string>>;
  readonly slotPreviewSource: (slot: ImageSlot | undefined) => string;
}

interface ImageState {
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ThumbSide, boolean>>;
  readonly noteVersion: string;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly setCurrentImages: Dispatch<
    SetStateAction<readonly DomainTypes.ImageRecord[]>
  >;
  readonly setDeletedSlots: Dispatch<
    SetStateAction<Readonly<Record<string, boolean | undefined>>>
  >;
  readonly setGeneratedThumbnails: Dispatch<
    SetStateAction<Readonly<Record<ThumbSide, boolean>>>
  >;
  readonly setNoteVersion: Dispatch<SetStateAction<string>>;
  readonly setPendingImages: Dispatch<
    SetStateAction<Readonly<Record<string, LockedFile | undefined>>>
  >;
}

type ImageDocumentState = Pick<
  ImageState,
  | "currentImages"
  | "noteVersion"
  | "pendingImages"
  | "setCurrentImages"
  | "setNoteVersion"
  | "setPendingImages"
>;
type ImageSlotState = Pick<
  ImageState,
  | "deletedSlots"
  | "generatedThumbnails"
  | "setDeletedSlots"
  | "setGeneratedThumbnails"
>;

interface ImageUiState {
  readonly activePasteSlot: string | undefined;
  readonly imagePreviewKey: string | undefined;
  readonly imagePreviewTriggerReference: LockedReferenceObject<
    LockedHTMLButtonElement | undefined
  >;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
  readonly setActivePasteSlot: Dispatch<SetStateAction<string | undefined>>;
  readonly setImagePreviewKey: Dispatch<SetStateAction<string | undefined>>;
  readonly setPendingScrapedImages: Dispatch<
    SetStateAction<Readonly<Record<string, string | undefined>>>
  >;
}

interface SlotPreviewOptions {
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly imagePreviews: Readonly<Record<string, string>>;
  readonly noteVersion: string;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
}

interface ImageResultOptions {
  readonly imagePreviews: Readonly<Record<string, string>>;
  readonly imageState: ImageState;
  readonly previewData: ImagePreviewData;
  readonly slotPreviewSource: (slot: ImageSlot | undefined) => string;
  readonly uiState: ImageUiState;
}

interface ImageSources {
  readonly imagePreviews: Readonly<Record<string, string>>;
  readonly previewData: ImagePreviewData;
  readonly slotPreviewSource: (slot: ImageSlot | undefined) => string;
}

interface ImageSourceResult {
  readonly activePasteSlot: string | undefined;
  readonly canPageImagePreview: boolean;
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ThumbSide, boolean>>;
  readonly imagePreviewIndex: number;
  readonly imagePreviewItem: ImagePreviewData["imagePreviewItem"];
  readonly imagePreviews: Readonly<Record<string, string>>;
}

interface ImageSurfaceResult {
  readonly imagePreviewItems: ImagePreviewData["imagePreviewItems"];
  readonly imagePreviewKey: string | undefined;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
  readonly previewNoteLabel: string;
  readonly setActivePasteSlot: ImageUiState["setActivePasteSlot"];
  readonly setPendingScrapedImages: ImageUiState["setPendingScrapedImages"];
  readonly slotPreviewSrc: (slot: ImageSlot | undefined) => string;
}

type ImageFileActions = Pick<
  UseNoteImagesResult,
  "clearSlotFile" | "markSlotDeleted" | "setSlotFile" | "undoSlotDelete"
>;
type ImageSlotActions = Pick<
  UseNoteImagesResult,
  "clearScrapedImage" | "setGeneratedThumbnail" | "showImagePreview"
>;
type ImagePreviewActions = Pick<
  UseNoteImagesResult,
  "closeImagePreview" | "loadNote" | "moveImagePreview" | "openImagePreview"
>;
type ImagePreviewSelectionActions = Pick<
  UseNoteImagesResult,
  "reset" | "selectImagePreviewSide"
>;

export default interface UseNoteImagesModelTypes {
  readonly ImageRecordList: ImageRecordList;
  readonly PendingImageMap: PendingImageMap;
  readonly DeletedSlotMap: DeletedSlotMap;
  readonly ThumbnailMap: ThumbnailMap;
  readonly ActivePasteSlotState: ActivePasteSlotState;
  readonly ScrapedImageMap: ScrapedImageMap;
  readonly PreviewSourceArguments: PreviewSourceArguments;
  readonly ImageState: ImageState;
  readonly ImageDocumentState: ImageDocumentState;
  readonly ImageSlotState: ImageSlotState;
  readonly ImageUiState: ImageUiState;
  readonly SlotPreviewOptions: SlotPreviewOptions;
  readonly ImageResultOptions: ImageResultOptions;
  readonly ImageSources: ImageSources;
  readonly ImageSourceResult: ImageSourceResult;
  readonly ImageSurfaceResult: ImageSurfaceResult;
  readonly ImageFileActions: ImageFileActions;
  readonly ImageSlotActions: ImageSlotActions;
  readonly ImagePreviewActions: ImagePreviewActions;
  readonly ImagePreviewSelectionActions: ImagePreviewSelectionActions;
  readonly ImagePreviewSources: ImagePreviewSources;
}
