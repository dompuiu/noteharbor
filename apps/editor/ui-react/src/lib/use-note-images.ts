import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import noteFormModule, { type ImageSlot, type ThumbSide } from "./note-form";
import type DomainTypes from "../types/domain";
import tableCellsModule from "./table-cells";

interface UseNoteImagesOptions {
  readonly denomination: string;
}

const { imageSlots, pickImage, pickSlot } = noteFormModule,
  { versionedImagePath } = tableCellsModule,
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
    context.setDeletedSlots((current) => {
      const returnValue = {
        ...current,
        [slot.key]: false,
      };
      return returnValue;
    });
    clearScrapedImageAction(slot.key, context.setPendingScrapedImages);
    if (slot.variant === "thumbnail") {
      context.setGeneratedThumbnails((current) => {
        const returnValue = {
          ...current,
          [slot.type]: false,
        };
        return returnValue;
      });
    }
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
  useNoteImages = function useNoteImages({
    denomination,
  }: UseNoteImagesOptions): {
    activePasteSlot: string | undefined;
    canPageImagePreview: boolean;
    clearScrapedImage: (slotKey: string) => void;
    clearSlotFile: (slot: ImageSlot) => void;
    closeImagePreview: () => void;
    currentImages: readonly DomainTypes.ImageRecord[];
    deletedSlots: Record<string, boolean | undefined>;
    generatedThumbnails: Record<ThumbSide, boolean>;
    imagePreviewIndex: number;
    imagePreviewItem: ImagePreviewItem | undefined;
    imagePreviewItems: readonly ImagePreviewItem[];
    imagePreviewKey: string | undefined;
    imagePreviews: Record<string, string>;
    loadNote: (note: DomainTypes.Note) => void;
    markSlotDeleted: (slot: ImageSlot) => void;
    moveImagePreview: (offset: number) => void;
    openImagePreview: (
      slot: ImageSlot,
      trigger: LockedHTMLButtonElement,
    ) => void;
    pendingImages: Record<string, File | undefined>;
    pendingScrapedImages: Record<string, string | undefined>;
    previewNoteLabel: string;
    reset: () => void;
    selectImagePreviewSide: (type: string) => void;
    setActivePasteSlot: Dispatch<SetStateAction<string | undefined>>;
    setGeneratedThumbnail: (type: ThumbSide, isChecked: boolean) => void;
    setPendingScrapedImages: Dispatch<
      SetStateAction<Record<string, string | undefined>>
    >;
    setSlotFile: (slot: ImageSlot, file: LockedFile | undefined) => void;
    showImagePreview: (itemPosition: number) => boolean;
    slotPreviewSrc: (slot: ImageSlot | undefined) => string;
    undoSlotDelete: (slot: ImageSlot) => void;
  } {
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

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.

export default useNoteImages;
