import type {
  NoteDraftImages,
  NoteFormState,
  ThumbSide,
} from "./note-form-types";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import noteFormModelModule from "./note-form-model";

const { deleteFieldForSlot, generateFieldForType, imageSlots, isCollectionId } =
    noteFormModelModule,
  applyDeletedSlotFields = function applyDeletedSlotFields(
    payload: ApiTypes.NoteInput,
    deletedSlots: Readonly<Record<string, boolean | undefined>>,
  ): void {
    for (const slot of imageSlots) {
      const isDeleted = deletedSlots[slot.key];
      if (isDeleted === true) {
        Reflect.set(payload, deleteFieldForSlot(slot), true);
      }
    }
  },
  applyPendingScrapedImageFields = function applyPendingScrapedImageFields(
    payload: ApiTypes.NoteInput,
    pendingImages: Readonly<Record<string, LockedFile | undefined>>,
    pendingScrapedImages: Readonly<Record<string, string | undefined>>,
  ): void {
    for (const [key, url] of Object.entries(pendingScrapedImages)) {
      const pendingImage = pendingImages[key];
      if (!pendingImage) {
        Reflect.set(payload, `${key}_url`, url);
      }
    }
  },
  applyGeneratedThumbnailFields = function applyGeneratedThumbnailFields(
    payload: ApiTypes.NoteInput,
    generatedThumbnails: Readonly<Record<ThumbSide, boolean>>,
  ): void {
    const thumbnailSides: ThumbSide[] = ["front", "back"];
    for (const type of thumbnailSides) {
      const isGenerated = generatedThumbnails[type];
      if (isGenerated) {
        Reflect.set(payload, generateFieldForType(type), true);
      }
    }
  },
  buildNotePayload = function buildNotePayload({
    deletedSlots,
    form,
    generatedThumbnails,
    pendingImages,
    pendingScrapedImages,
    scrapeDetails,
  }: Readonly<Omit<NoteDraftImages, "currentImages">> & {
    readonly form: NoteFormState;
    readonly scrapeDetails: DomainTypes.JsonValue | undefined;
  }): ApiTypes.NoteInput {
    const payload: ApiTypes.NoteInput = {
      ...form,
      ...pendingImages,
      scraped_data: scrapeDetails,
    };

    applyDeletedSlotFields(payload, deletedSlots);
    applyPendingScrapedImageFields(
      payload,
      pendingImages,
      pendingScrapedImages,
    );
    applyGeneratedThumbnailFields(payload, generatedThumbnails);

    return payload;
  },
  validateNoteDraft = function validateNoteDraft({
    targetCollectionId,
  }: {
    readonly targetCollectionId: number | undefined;
  }): string | undefined {
    if (!isCollectionId(targetCollectionId)) {
      return "Select a collection before saving the note.";
    }

    return undefined;
  },
  noteFormPayloadModule = {
    buildNotePayload,
    validateNoteDraft,
  };

export default noteFormPayloadModule;
