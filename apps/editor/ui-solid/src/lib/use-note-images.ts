/* oxlint-disable eslint/arrow-body-style, eslint/func-name-matching, eslint/max-lines, eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, import/no-named-export, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-boolean-name -- Image draft state, preview data, and file actions share one editor model. */
import { createEffect, createMemo, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import noteFormModule, { type ImageSlot, type ThumbSide } from "./note-form";
import noteImagePreviewModule, {
  type ImagePreviewData,
  type ImagePreviewItem,
} from "./note-image-preview";
import tableCellsModule from "./table-cells";

type Update<Value> = Value | ((current: Value) => Value);

interface UseNoteImagesOptions {
  readonly denomination: () => string;
}

interface NoteImagesModel {
  readonly activePasteSlot: string | undefined;
  readonly canPageImagePreview: boolean;
  readonly clearScrapedImage: (slotKey: string) => void;
  readonly clearSlotFile: (slot: ImageSlot) => void;
  readonly closeImagePreview: () => void;
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ThumbSide, boolean>>;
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
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
  readonly previewNoteLabel: string;
  readonly reset: () => void;
  readonly selectImagePreviewSide: (type: string) => void;
  readonly setActivePasteSlot: (update: Update<string | undefined>) => void;
  readonly setGeneratedThumbnail: (type: ThumbSide, isChecked: boolean) => void;
  readonly setPendingScrapedImages: (
    update: Update<Readonly<Record<string, string | undefined>>>,
  ) => void;
  readonly setSlotFile: (slot: ImageSlot, file: LockedFile | undefined) => void;
  readonly showImagePreview: (itemPosition: number) => boolean;
  readonly slotPreviewSrc: (slot: ImageSlot | undefined) => string;
  readonly undoSlotDelete: (slot: ImageSlot) => void;
}

const { imageSlots, pickImage } = noteFormModule,
  { versionedImagePath } = tableCellsModule,
  { buildImagePreviewData, emptyGeneratedThumbnails, firstNonEmptyString } =
    noteImagePreviewModule,
  applyUpdateSolid = function applyUpdateSolid<Value>(
    currentSolid: Value,
    updateSolid: Update<Value>,
  ): Value {
    if (typeof updateSolid === "function") {
      return (updateSolid as (value: Value) => Value)(currentSolid);
    }
    return updateSolid;
  },
  createPendingImagePreviewsSolid = function createPendingImagePreviewsSolid(
    pendingImages: Readonly<Record<string, LockedFile | undefined>>,
  ): Record<string, string> {
    const nextPreviewsSolid: Record<string, string> = {};
    for (const slotSolid of imageSlots) {
      const fileSolid = pendingImages[slotSolid.key];
      if (fileSolid) {
        nextPreviewsSolid[slotSolid.key] = URL.createObjectURL(fileSolid);
      }
    }
    return nextPreviewsSolid;
  },
  revokeImagePreviewsSolid = function revokeImagePreviewsSolid(
    imagePreviewsSolid: Readonly<Record<string, string>>,
  ): void {
    for (const urlSolid of Object.values(imagePreviewsSolid)) {
      URL.revokeObjectURL(urlSolid);
    }
  },
  storedSlotPreviewSolid = function storedSlotPreviewSolid(
    currentImages: readonly DomainTypes.ImageRecord[],
    noteVersion: string,
    slotSolid: ImageSlot,
  ): string {
    return (
      versionedImagePath(
        pickImage(currentImages, slotSolid.type, slotSolid.variant)?.localPath,
        noteVersion,
      ) ?? ""
    );
  },
  useNoteImagesSolid = function useNoteImagesSolid(
    optionsSolid: UseNoteImagesOptions,
  ): NoteImagesModel {
    const [currentImages, setCurrentImages] = createSignal<
        readonly DomainTypes.ImageRecord[]
      >([]),
      [noteVersion, setNoteVersion] = createSignal(""),
      [pendingImages, setPendingImages] = createSignal<
        Record<string, LockedFile | undefined>
      >({}),
      [deletedSlots, setDeletedSlots] = createSignal<
        Record<string, boolean | undefined>
      >({}),
      [generatedThumbnails, setGeneratedThumbnails] = createSignal<
        Record<ThumbSide, boolean>
      >(emptyGeneratedThumbnails()),
      [activePasteSlotSignal, setActivePasteSlotSignal] = createSignal<
        string | undefined
      >(),
      [imagePreviewKeySignal, setImagePreviewKeySignal] = createSignal<
        string | undefined
      >(),
      [pendingScrapedImages, setPendingScrapedImagesSignal] = createSignal<
        Record<string, string | undefined>
      >({}),
      imagePreviewTriggerReferenceSolid: {
        current?: LockedHTMLButtonElement;
      } = {},
      imagePreviewsMemoSolid = createMemo<Record<string, string>>(() =>
        createPendingImagePreviewsSolid(pendingImages()),
      ),
      setActivePasteSlotSolid = function setActivePasteSlotSolid(
        updateSolid: Update<string | undefined>,
      ): void {
        setActivePasteSlotSignal((currentSolid) =>
          applyUpdateSolid(currentSolid, updateSolid),
        );
      },
      setPendingScrapedImagesSolid = function setPendingScrapedImagesSolid(
        updateSolid: Update<Readonly<Record<string, string | undefined>>>,
      ): void {
        setPendingScrapedImagesSignal((currentSolid) =>
          applyUpdateSolid(currentSolid, updateSolid),
        );
      },
      setPendingImagesValueSolid = function setPendingImagesValueSolid(
        updateSolid: Update<Readonly<Record<string, LockedFile | undefined>>>,
      ): void {
        setPendingImages((currentSolid) =>
          applyUpdateSolid(currentSolid, updateSolid),
        );
      },
      setDeletedSlotsValueSolid = function setDeletedSlotsValueSolid(
        updateSolid: Update<Readonly<Record<string, boolean | undefined>>>,
      ): void {
        setDeletedSlots((currentSolid) =>
          applyUpdateSolid(currentSolid, updateSolid),
        );
      },
      setGeneratedThumbnailsValueSolid =
        function setGeneratedThumbnailsValueSolid(
          updateSolid: Update<Readonly<Record<ThumbSide, boolean>>>,
        ): void {
          setGeneratedThumbnails((currentSolid) =>
            applyUpdateSolid(currentSolid, updateSolid),
          );
        },
      slotPreviewSourceSolid = function slotPreviewSource_Solid(
        slotSolid: ImageSlot | undefined,
      ): string {
        if (!slotSolid || deletedSlots()[slotSolid.key] === true) {
          return "";
        }
        return (
          firstNonEmptyString(
            imagePreviewsMemoSolid()[slotSolid.key],
            pendingScrapedImages()[slotSolid.key],
          ) ?? storedSlotPreviewSolid(currentImages(), noteVersion(), slotSolid)
        );
      },
      previewDataMemoSolid = createMemo<ImagePreviewData>(() => {
        return buildImagePreviewData(
          optionsSolid.denomination(),
          imagePreviewKeySignal(),
          {
            imagePreviews: imagePreviewsMemoSolid(),
            pendingScrapedImages: pendingScrapedImages(),
            slotPreviewSrc: slotPreviewSourceSolid,
          },
        );
      }),
      clearScrapedImageSolid = function clearScrapedImageSolid(
        slotKeySolid: string,
      ): void {
        setPendingScrapedImagesSolid((currentSolid) => {
          const scrapedImageSolid = currentSolid[slotKeySolid];
          if (scrapedImageSolid === undefined || scrapedImageSolid === "") {
            return currentSolid;
          }
          const nextSolid = { ...currentSolid };
          Reflect.deleteProperty(nextSolid, slotKeySolid);
          return nextSolid;
        });
      },
      markSlotLiveSolid = function markSlotLiveSolid(
        slotSolid: ImageSlot,
      ): void {
        setDeletedSlotsValueSolid((currentSolid) => ({
          ...currentSolid,
          [slotSolid.key]: false,
        }));
      },
      resetGeneratedThumbnailSolid = function resetGeneratedThumbnailSolid(
        slotSolid: ImageSlot,
      ): void {
        if (slotSolid.variant === "thumbnail") {
          setGeneratedThumbnailsValueSolid((currentSolid) => {
            return {
              ...currentSolid,
              [slotSolid.type]: false,
            };
          });
        }
      },
      setSlotFileSolid = function setSlotFileSolid(
        slotSolid: ImageSlot,
        fileSolid: LockedFile | undefined,
      ): void {
        if (!fileSolid || !fileSolid.type.startsWith("image/")) {
          return;
        }
        setPendingImagesValueSolid((currentSolid) => ({
          ...currentSolid,
          [slotSolid.key]: fileSolid,
        }));
        markSlotLiveSolid(slotSolid);
        clearScrapedImageSolid(slotSolid.key);
        resetGeneratedThumbnailSolid(slotSolid);
        setActivePasteSlotSignal(slotSolid.key);
      },
      clearSlotFileSolid = function clearSlotFileSolid(
        slotSolid: ImageSlot,
      ): void {
        setPendingImagesValueSolid((currentSolid) => {
          const nextImagesSolid = { ...currentSolid };
          Reflect.deleteProperty(nextImagesSolid, slotSolid.key);
          return nextImagesSolid;
        });
      },
      markSlotDeletedSolid = function markSlotDeletedSolid(
        slotSolid: ImageSlot,
      ): void {
        clearSlotFileSolid(slotSolid);
        clearScrapedImageSolid(slotSolid.key);
        setDeletedSlotsValueSolid((currentSolid) => ({
          ...currentSolid,
          [slotSolid.key]: true,
        }));
        resetGeneratedThumbnailSolid(slotSolid);
      },
      undoSlotDeleteSolid = markSlotLiveSolid,
      setGeneratedThumbnailSolid = function setGeneratedThumbnailSolid(
        typeSolid: ThumbSide,
        isCheckedSolid: boolean,
      ): void {
        setGeneratedThumbnailsValueSolid((currentSolid) => {
          return {
            ...currentSolid,
            [typeSolid]: isCheckedSolid,
          };
        });
      },
      openImagePreviewSolid = function openImagePreviewSolid(
        slotSolid: ImageSlot,
        triggerSolid: LockedHTMLButtonElement,
      ): void {
        imagePreviewTriggerReferenceSolid.current = triggerSolid;
        setImagePreviewKeySignal(slotSolid.key);
      },
      isShowImagePreviewSolid = function showImagePreviewSolid(
        itemPositionSolid: number,
      ): boolean {
        const itemSolid =
          previewDataMemoSolid().imagePreviewItems.at(itemPositionSolid);
        if (!itemSolid) {
          return false;
        }
        setImagePreviewKeySignal(itemSolid.key);
        return true;
      },
      moveImagePreviewSolid = function moveImagePreviewSolid(
        offsetSolid: number,
      ): void {
        const itemsSolid = previewDataMemoSolid().imagePreviewItems;
        if (itemsSolid.length === 0) {
          return;
        }
        const nextSolid =
          itemsSolid[
            (previewDataMemoSolid().imagePreviewIndex +
              offsetSolid +
              itemsSolid.length) %
              itemsSolid.length
          ];
        setImagePreviewKeySignal(nextSolid.key);
      },
      selectImagePreviewSideSolid = function selectImagePreviewSideSolid(
        typeSolid: string,
      ): void {
        const itemSolid = previewDataMemoSolid().imagePreviewItems.find(
          (candidateSolid) => candidateSolid.type === typeSolid,
        );
        if (itemSolid) {
          setImagePreviewKeySignal(itemSolid.key);
        }
      },
      closeImagePreviewSolid = function closeImagePreviewSolid(): void {
        setImagePreviewKeySignal(undefined);
      },
      loadNoteSolid = function loadNoteSolid(
        noteSolid: DomainTypes.Note,
      ): void {
        setCurrentImages(noteSolid.images);
        setNoteVersion(noteSolid.updated_at ?? "");
      },
      resetSolid = function resetSolid(): void {
        setCurrentImages([]);
        setNoteVersion("");
        setPendingImages({});
        setDeletedSlots({});
        setGeneratedThumbnails(emptyGeneratedThumbnails());
        setActivePasteSlotSignal(undefined);
        setImagePreviewKeySignal(undefined);
        setPendingScrapedImagesSolid({});
      };

    createEffect(
      () => imagePreviewsMemoSolid(),
      (previewsSolid) => {
        return (): void => {
          revokeImagePreviewsSolid(previewsSolid);
        };
      },
    );

    createEffect(
      () => ({
        index: previewDataMemoSolid().imagePreviewIndex,
        key: imagePreviewKeySignal(),
      }),
      (stateSolid) => {
        if (stateSolid.key !== undefined && stateSolid.index === -1) {
          setImagePreviewKeySignal(undefined);
        }
      },
    );

    createEffect(
      () => imagePreviewKeySignal(),
      (keySolid) => {
        if (keySolid !== undefined) {
          return;
        }
        const triggerSolid = imagePreviewTriggerReferenceSolid.current;
        imagePreviewTriggerReferenceSolid.current = undefined;
        if (triggerSolid?.isConnected === true) {
          triggerSolid.focus();
        }
      },
    );

    return {
      get activePasteSlot(): string | undefined {
        return activePasteSlotSignal();
      },
      get canPageImagePreview(): boolean {
        return previewDataMemoSolid().canPageImagePreview;
      },
      clearScrapedImage: clearScrapedImageSolid,
      clearSlotFile: clearSlotFileSolid,
      closeImagePreview: closeImagePreviewSolid,
      get currentImages(): readonly DomainTypes.ImageRecord[] {
        return currentImages();
      },
      get deletedSlots(): Readonly<Record<string, boolean | undefined>> {
        return deletedSlots();
      },
      get generatedThumbnails(): Readonly<Record<ThumbSide, boolean>> {
        return generatedThumbnails();
      },
      get imagePreviewIndex(): number {
        return previewDataMemoSolid().imagePreviewIndex;
      },
      get imagePreviewItem(): ImagePreviewItem | undefined {
        return previewDataMemoSolid().imagePreviewItem;
      },
      get imagePreviewItems(): readonly ImagePreviewItem[] {
        return previewDataMemoSolid().imagePreviewItems;
      },
      get imagePreviewKey(): string | undefined {
        return imagePreviewKeySignal();
      },
      get imagePreviews(): Record<string, string> {
        return imagePreviewsMemoSolid();
      },
      loadNote: loadNoteSolid,
      markSlotDeleted: markSlotDeletedSolid,
      moveImagePreview: moveImagePreviewSolid,
      openImagePreview: openImagePreviewSolid,
      get pendingImages(): Readonly<Record<string, LockedFile | undefined>> {
        return pendingImages();
      },
      get pendingScrapedImages(): Readonly<Record<string, string | undefined>> {
        return pendingScrapedImages();
      },
      get previewNoteLabel(): string {
        return previewDataMemoSolid().previewNoteLabel;
      },
      reset: resetSolid,
      selectImagePreviewSide: selectImagePreviewSideSolid,
      setActivePasteSlot: setActivePasteSlotSolid,
      setGeneratedThumbnail: setGeneratedThumbnailSolid,
      setPendingScrapedImages: setPendingScrapedImagesSolid,
      setSlotFile: setSlotFileSolid,
      showImagePreview: isShowImagePreviewSolid,
      slotPreviewSrc: slotPreviewSourceSolid,
      undoSlotDelete: undoSlotDeleteSolid,
    };
  };

export type { NoteImagesModel };
export default useNoteImagesSolid;
