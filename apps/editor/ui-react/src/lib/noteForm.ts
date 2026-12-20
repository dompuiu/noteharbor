import {
  createNote,
  getNotes,
  moveNote,
  reorderNotes,
  updateNote,
} from "./api";
import type { NoteInput } from "../types/api";
import type { ImageRecord, JsonValue, Note } from "../types/domain";

export type PositionMode = "keep" | "start" | "end" | "before" | "after";
export type ThumbSide = "front" | "back";
type ImageVariant = "full" | "thumbnail";
export type SaveIntent = "stay" | "return";

const NOTE_FIELD_LABELS = {
    catalog_number: "Catalog #",
    denomination: "Denomination",
    grade: "Grade",
    grading_company: "Grading Company",
    issue_date: "Date",
    notes: "Notes",
    serial: "Serial",
    url: "URL",
    watermark: "Watermark",
  } as const,
  // Display and paste order; NOTE_FIELD_LABELS stays sorted for sort-keys.
  NOTE_TEXT_FIELD_NAMES: TextFieldName[] = [
    "denomination",
    "issue_date",
    "catalog_number",
    "grading_company",
    "grade",
    "watermark",
    "serial",
    "url",
    "notes",
  ],
  TEXT_FIELD_NAMES = new Set<string>(NOTE_TEXT_FIELD_NAMES),
  emptyNoteForm: NoteFormState = {
    catalog_number: "",
    denomination: "",
    grade: "",
    grading_company: "",
    issue_date: "",
    notes: "",
    owned: false,
    serial: "",
    tags: [],
    url: "",
    watermark: "",
  },
  imageSlots: ImageSlot[] = [
    {
      key: "image_front_full",
      label: "Front full",
      type: "front",
      variant: "full",
    },
    {
      key: "image_back_full",
      label: "Back full",
      type: "back",
      variant: "full",
    },
    {
      key: "image_front_thumbnail",
      label: "Front thumbnail",
      type: "front",
      variant: "thumbnail",
    },
    {
      key: "image_back_thumbnail",
      label: "Back thumbnail",
      type: "back",
      variant: "thumbnail",
    },
  ],
  isTextFieldName = function isTextFieldName(
    name: string,
  ): name is TextFieldName {
    return TEXT_FIELD_NAMES.has(name);
  },
  isCollectionId = function isCollectionId(
    value: number | null,
  ): value is number {
    return Number.isInteger(value);
  },
  needsPositionReference = function needsPositionReference(
    mode: PositionMode,
  ): boolean {
    return mode === "before" || mode === "after";
  },
  fieldInputId = function fieldInputId(name: string): string {
    return `edit-note-${name}`;
  },
  jsonObjectEntries = function jsonObjectEntries(
    value: JsonValue | null,
  ): [string, JsonValue][] {
    if (!value || typeof value !== "object") {
      return [];
    }

    return Object.entries(value);
  },
  noteToForm = function noteToForm(note: Note): NoteFormState {
    return {
      catalog_number: note.catalog_number ?? "",
      denomination: note.denomination ?? "",
      grade: note.grade ?? "",
      grading_company: note.grading_company ?? "",
      issue_date: note.issue_date ?? "",
      notes: note.notes ?? "",
      owned: note.owned,
      serial: note.serial ?? "",
      tags: note.tags.map((tag) => tag.name),
      url: note.url ?? "",
      watermark: note.watermark ?? "",
    };
  },
  pickImage = function pickImage(
    images: ImageRecord[],
    type: string,
    variant: string,
  ): ImageRecord | null {
    return (
      images.find(
        (image) => image.type === type && image.variant === variant,
      ) ?? null
    );
  },
  // The editor's card descriptor for a type and variant. It is the slot the
  // Reader sees, not the image row the slot paints.
  pickSlot = function pickSlot(
    slots: ImageSlot[],
    type: string,
    variant: string,
  ): ImageSlot | null {
    return (
      slots.find((slot) => slot.type === type && slot.variant === variant) ??
      null
    );
  },
  hasEffectiveImage = function hasEffectiveImage({
    currentImage,
    pendingImage,
    isDeleted,
  }: {
    currentImage: ImageRecord | null;
    pendingImage: File | null | undefined;
    isDeleted: boolean;
  }): boolean {
    if (pendingImage) {
      return true;
    }

    return Boolean(currentImage) && !isDeleted;
  },
  deleteFieldForSlot = function deleteFieldForSlot(slot: ImageSlot): string {
    return `delete_image_${slot.type}_${slot.variant}`;
  },
  generateFieldForType = function generateFieldForType(
    type: ThumbSide,
  ): string {
    return `generate_image_${type}_thumbnail_from_full`;
  },
  slotOriginLabel = function slotOriginLabel(
    origin: string | undefined,
  ): string {
    if (origin === "scraped") {
      return "Scraped";
    }

    if (origin === "generated") {
      return "Generated";
    }

    return origin === "uploaded" ? "Uploaded" : "";
  },
  // Everything that makes the form "changed": the text fields and tags plus
  // The parts that are not in `form` (images, scrape results, position, and the
  // Destination Collection). Focus, blur, opening pickers, and async loads
  // Finishing are absent on purpose, so they never arm the unsaved prompt.
  serializeEditorState = function serializeEditorState(
    state: EditorState,
  ): string {
    const deletedSlots = Object.keys(state.deletedSlots)
      .filter((key) => state.deletedSlots[key])
      .sort();

    return JSON.stringify({
      deletedSlots,
      destinationCollectionId: state.destinationCollectionId ?? null,
      form: state.form,
      generatedThumbnails: state.generatedThumbnails,
      images: state.currentImages
        .map((image) => `${image.type}:${image.variant}:${image.localPath}`)
        .sort(),
      pendingImages: Object.entries(state.pendingImages)
        .map(([key, file]) => `${key}:${file?.name ?? ""}:${file?.size ?? ""}`)
        .sort(),
      pendingScrapedImages: Object.keys(state.pendingScrapedImages).sort(),
      positionMode: state.positionMode,
      positionReferenceId: state.positionReferenceId ?? null,
      scrapeDetails: state.scrapeDetails ?? null,
    });
  },
  buildNotePayload = function buildNotePayload({
    deletedSlots,
    form,
    generatedThumbnails,
    pendingImages,
    pendingScrapedImages,
    scrapeDetails,
  }: Omit<NoteDraftImages, "currentImages"> & {
    form: NoteFormState;
    scrapeDetails: JsonValue | null;
  }): NoteInput {
    const payload: NoteInput = {
      ...form,
      ...pendingImages,
      scraped_data: scrapeDetails,
    };

    imageSlots.forEach((slot) => {
      if (deletedSlots[slot.key]) {
        payload[deleteFieldForSlot(slot)] = true;
      }
    });

    for (const [key, url] of Object.entries(pendingScrapedImages)) {
      if (!pendingImages[key]) {
        payload[`${key}_url`] = url;
      }
    }

    {
      const thumbnailSides: ThumbSide[] = ["front", "back"];
      thumbnailSides.forEach((type) => {
        if (generatedThumbnails[type]) {
          payload[generateFieldForType(type)] = true;
        }
      });
    }

    return payload;
  },
  validateNoteDraft = function validateNoteDraft({
    targetCollectionId,
  }: {
    targetCollectionId: number | null;
  }): string | null {
    if (!isCollectionId(targetCollectionId)) {
      return "Select a collection before saving the note.";
    }

    return null;
  },
  orderNotesAfterSave = async function orderNotesAfterSave({
    collectionId,
    positionMode,
    positionReferenceId,
    savedNoteId,
  }: {
    collectionId: number;
    positionMode: PositionMode;
    positionReferenceId: number | null;
    savedNoteId: number;
  }): Promise<Note[] | null> {
    if (positionMode === "keep") {
      return null;
    }

    // Re-fetch to avoid using a stale snapshot from form-open time.
    const { notes: freshNotes } = await getNotes(collectionId),
      withoutSaved = freshNotes
        .filter((note) => note.id !== savedNoteId)
        .map((note) => note.id);

    let nextOrder: number[];

    if (positionMode === "start") {
      nextOrder = [savedNoteId, ...withoutSaved];
    } else if (positionMode === "end") {
      nextOrder = [...withoutSaved, savedNoteId];
    } else {
      const referenceIndex =
        positionReferenceId == null
          ? -1
          : withoutSaved.indexOf(positionReferenceId);

      if (referenceIndex === -1) {
        nextOrder = [...withoutSaved, savedNoteId];
      } else {
        const insertAt =
          positionMode === "before" ? referenceIndex : referenceIndex + 1;
        nextOrder = [
          ...withoutSaved.slice(0, insertAt),
          savedNoteId,
          ...withoutSaved.slice(insertAt),
        ];
      }
    }

    {
      const result = await reorderNotes(nextOrder, collectionId);
      return result.notes;
    }
  },
  // The submit path behind the editor's form. It owns every write a save makes
  // And returns what happened, so the screen can decide where to land without
  // Repeating any of it.
  saveNoteDraft = async function saveNoteDraft({
    destinationCollectionId,
    draft,
    isCreateMode,
    movingToDifferentCollection,
    noteId,
    positionMode,
    positionReferenceId,
    selectedCollectionId,
    targetCollectionId,
  }: SaveNoteDraftInput): Promise<SaveNoteDraftResult> {
    const payload = buildNotePayload(draft),
      saved = isCreateMode
        ? await createNote(payload, targetCollectionId)
        : await updateNote(Number(noteId), payload, selectedCollectionId);

    if (!isCreateMode && movingToDifferentCollection) {
      if (selectedCollectionId === null || destinationCollectionId === null) {
        throw new Error("Select a collection before saving the note.");
      }

      const moved = await moveNote(
        saved.note.id,
        selectedCollectionId,
        destinationCollectionId,
        { mode: positionMode, referenceId: positionReferenceId },
      );

      return { moved: true, note: moved.note, reorderedNotes: null };
    }

    {
      const reorderedNotes = await orderNotesAfterSave({
        collectionId: targetCollectionId,
        positionMode,
        positionReferenceId,
        savedNoteId: saved.note.id,
      });

      return { moved: false, note: saved.note, reorderedNotes };
    }
  };
export { NOTE_FIELD_LABELS, NOTE_TEXT_FIELD_NAMES, emptyNoteForm, imageSlots };

export type TextFieldName = keyof typeof NOTE_FIELD_LABELS;

export interface NoteFormState {
  denomination: string;
  issue_date: string;
  catalog_number: string;
  grading_company: string;
  grade: string;
  watermark: string;
  serial: string;
  url: string;
  notes: string;
  owned: boolean;
  tags: string[];
  [field: string]: string | boolean | string[];
}

export interface ImageSlot {
  key: string;
  type: ThumbSide;
  variant: ImageVariant;
  label: string;
}

export interface NoteDraftImages {
  currentImages: ImageRecord[];
  deletedSlots: Record<string, boolean | undefined>;
  generatedThumbnails: Record<ThumbSide, boolean>;
  pendingImages: Record<string, File | undefined>;
  pendingScrapedImages: Record<string, string | null | undefined>;
}

export interface EditorState extends NoteDraftImages {
  destinationCollectionId: number | null;
  form: NoteFormState;
  positionMode: PositionMode;
  positionReferenceId: number | null;
  scrapeDetails: JsonValue | null;
}

interface SaveNoteDraftInput {
  destinationCollectionId: number | null;
  draft: Omit<NoteDraftImages, "currentImages"> & {
    form: NoteFormState;
    scrapeDetails: JsonValue | null;
  };
  isCreateMode: boolean;
  movingToDifferentCollection: boolean;
  noteId: number | string | null;
  positionMode: PositionMode;
  positionReferenceId: number | null;
  selectedCollectionId: number | null;
  targetCollectionId: number;
}

interface SaveNoteDraftResult {
  moved: boolean;
  note: Note;
  reorderedNotes: Note[] | null;
}

export {
  buildNotePayload,
  fieldInputId,
  hasEffectiveImage,
  isCollectionId,
  isTextFieldName,
  jsonObjectEntries,
  needsPositionReference,
  noteToForm,
  orderNotesAfterSave,
  pickImage,
  pickSlot,
  saveNoteDraft,
  serializeEditorState,
  slotOriginLabel,
  validateNoteDraft,
};
