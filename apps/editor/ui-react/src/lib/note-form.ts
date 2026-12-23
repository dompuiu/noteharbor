import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

type PositionMode = "keep" | "start" | "end" | "before" | "after";
type ThumbSide = "front" | "back";
type ImageVariant = "full" | "thumbnail";
type SaveIntent = "stay" | "return";

interface SaveSuccessResult {
  readonly collection?: DomainTypes.Collection;
  readonly intent: SaveIntent;
  readonly message?: string;
  readonly note: DomainTypes.Note;
  readonly reorderedNotes?: readonly DomainTypes.Note[];
}

type SaveSuccessHandler = (result: SaveSuccessResult) => void;

const { createNote, getNotes, moveNote, reorderNotes, updateNote } = apiModule,
  NOTE_FIELD_LABELS = {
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
  NOTE_TEXT_FIELD_NAMES: readonly TextFieldName[] = [
    "catalog_number",
    "denomination",
    "grade",
    "grading_company",
    "issue_date",
    "notes",
    "serial",
    "url",
    "watermark",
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
    value: number | undefined,
  ): value is number {
    return Number.isInteger(value);
  },
  doesNeedPositionReference = function doesNeedPositionReference(
    mode: PositionMode,
  ): boolean {
    return mode === "before" || mode === "after";
  },
  fieldInputId = function fieldInputId(name: string): string {
    return `edit-note-${name}`;
  },
  jsonObjectEntries = function jsonObjectEntries(
    value: DomainTypes.JsonValue | undefined,
  ): readonly [string, DomainTypes.JsonValue][] {
    if (
      value === null ||
      value === undefined ||
      typeof value !== "object" ||
      Array.isArray(value)
    ) {
      return [];
    }

    return Object.entries(value);
  },
  noteToForm = function noteToForm(note: DomainTypes.Note): NoteFormState {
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
    images: readonly DomainTypes.ImageRecord[],
    type: string,
    variant: string,
  ): DomainTypes.ImageRecord | undefined {
    return images.find(
      (image) => image.type === type && image.variant === variant,
    );
  },
  // The editor's card descriptor for a type and variant. It is the slot the
  // Reader sees, not the image row the slot paints.
  pickSlot = function pickSlot(
    slots: readonly ImageSlot[],
    type: string,
    variant: string,
  ): ImageSlot | undefined {
    return slots.find((slot) => slot.type === type && slot.variant === variant);
  },
  hasEffectiveImage = function hasEffectiveImage({
    currentImage,
    pendingImage,
    isDeleted,
  }: {
    readonly currentImage: DomainTypes.ImageRecord | undefined;
    readonly pendingImage: LockedFile | undefined;
    readonly isDeleted: boolean;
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

    if (origin === "uploaded") {
      return "Uploaded";
    }
    return "";
  },
  // Everything that makes the form "changed": the text fields and tags plus
  // The parts that are not in `form` (images, scrape results, position, and the
  // Destination Collection). Focus, blur, opening pickers, and async loads
  // Finishing are absent on purpose, so they never arm the unsaved prompt.
  serializeEditorState = function serializeEditorState(
    state: EditorState,
  ): string {
    const deletedSlots = Object.keys(state.deletedSlots).filter(
        (key) => state.deletedSlots[key] === true,
      ),
      images = state.currentImages.map(
        (image) => `${image.type}:${image.variant}:${image.localPath}`,
      ),
      pendingImages = Object.entries(state.pendingImages).map(
        ([key, file]: readonly [string, LockedFile | undefined]) =>
          `${key}:${file?.name ?? ""}:${file?.size ?? ""}`,
      ),
      pendingScrapedImages = Object.keys(state.pendingScrapedImages);
    deletedSlots.sort(
      (left, right) => Number(left > right) - Number(left < right),
    );
    images.sort((left, right) => Number(left > right) - Number(left < right));
    pendingImages.sort(
      (left, right) => Number(left > right) - Number(left < right),
    );
    pendingScrapedImages.sort(
      (left, right) => Number(left > right) - Number(left < right),
    );

    return JSON.stringify({
      deletedSlots,
      destinationCollectionId: state.destinationCollectionId,
      form: state.form,
      generatedThumbnails: state.generatedThumbnails,
      images,
      pendingImages,
      pendingScrapedImages,
      positionMode: state.positionMode,
      positionReferenceId: state.positionReferenceId,
      scrapeDetails: state.scrapeDetails,
    });
  },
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
  insertSavedAt = function insertSavedAt(
    withoutSaved: readonly number[],
    savedNoteId: number,
    insertAt: number,
  ): readonly number[] {
    return [
      ...withoutSaved.slice(0, insertAt),
      savedNoteId,
      ...withoutSaved.slice(insertAt),
    ];
  },
  resolveReferenceIndex = function resolveReferenceIndex(
    positionReferenceId: number | undefined,
    withoutSaved: readonly number[],
  ): number {
    if (positionReferenceId === undefined) {
      return -1;
    }
    return withoutSaved.indexOf(positionReferenceId);
  },
  insertAfterPosition = function insertAfterPosition({
    positionMode,
    positionReferenceId,
    savedNoteId,
    withoutSaved,
  }: {
    readonly positionMode: PositionMode;
    readonly positionReferenceId: number | undefined;
    readonly savedNoteId: number;
    readonly withoutSaved: readonly number[];
  }): readonly number[] {
    const referenceIndex = resolveReferenceIndex(
      positionReferenceId,
      withoutSaved,
    );

    if (referenceIndex === -1) {
      return insertSavedAt(withoutSaved, savedNoteId, withoutSaved.length);
    }

    if (positionMode === "before") {
      return insertSavedAt(withoutSaved, savedNoteId, referenceIndex);
    }
    return insertSavedAt(withoutSaved, savedNoteId, referenceIndex + 1);
  },
  orderedNoteIds = function orderedNoteIds({
    positionMode,
    positionReferenceId,
    savedNoteId,
    withoutSaved,
  }: {
    readonly positionMode: PositionMode;
    readonly positionReferenceId: number | undefined;
    readonly savedNoteId: number;
    readonly withoutSaved: readonly number[];
  }): readonly number[] {
    if (positionMode === "start") {
      return [savedNoteId, ...withoutSaved];
    }

    if (positionMode === "end") {
      return [...withoutSaved, savedNoteId];
    }

    return insertAfterPosition({
      positionMode,
      positionReferenceId,
      savedNoteId,
      withoutSaved,
    });
  },
  orderNotesAfterSave = async function orderNotesAfterSave({
    collectionId,
    positionMode,
    positionReferenceId,
    savedNoteId,
  }: {
    readonly collectionId: number;
    readonly positionMode: PositionMode;
    readonly positionReferenceId: number | undefined;
    readonly savedNoteId: number;
  }): Promise<readonly DomainTypes.Note[] | undefined> {
    if (positionMode === "keep") {
      return undefined;
    }

    // Re-fetch to avoid using a stale snapshot from form-open time.
    const { notes: freshNotes } = await getNotes(collectionId),
      withoutSaved = freshNotes
        .filter((note) => note.id !== savedNoteId)
        .map((note) => note.id),
      nextOrder = orderedNoteIds({
        positionMode,
        positionReferenceId,
        savedNoteId,
        withoutSaved,
      }),
      result = await reorderNotes(nextOrder, collectionId);
    return result.notes;
  },
  writeSavedNote = async function writeSavedNote({
    draft,
    isCreateMode,
    noteId,
    selectedCollectionId,
    targetCollectionId,
  }: {
    readonly draft: SaveNoteDraftInput["draft"];
    readonly isCreateMode: boolean;
    readonly noteId: SaveNoteDraftInput["noteId"];
    readonly selectedCollectionId: number | undefined;
    readonly targetCollectionId: number;
  }): Promise<ApiTypes.NotePayload> {
    const payload = buildNotePayload(draft);
    if (isCreateMode) {
      return createNote(payload, targetCollectionId);
    }
    return updateNote(Number(noteId), payload, selectedCollectionId);
  },
  finishSavedNote = async function finishSavedNote(
    {
      destinationCollectionId,
      isCreateMode,
      movingToDifferentCollection,
      positionMode,
      positionReferenceId,
      selectedCollectionId,
      targetCollectionId,
    }: SaveNoteDraftInput,
    saved: Awaited<ReturnType<typeof writeSavedNote>>,
  ): Promise<SaveNoteDraftResult> {
    if (!isCreateMode && movingToDifferentCollection) {
      if (
        selectedCollectionId === undefined ||
        destinationCollectionId === undefined
      ) {
        throw new Error("Select a collection before saving the note.");
      }

      const moved = await moveNote({
        collectionId: selectedCollectionId,
        id: saved.note.id,
        position: { mode: positionMode, referenceId: positionReferenceId },
        targetCollectionId: destinationCollectionId,
      });

      return { moved: true, note: moved.note, reorderedNotes: undefined };
    }

    const reorderedNotes = await orderNotesAfterSave({
      collectionId: targetCollectionId,
      positionMode,
      positionReferenceId,
      savedNoteId: saved.note.id,
    });

    return { moved: false, note: saved.note, reorderedNotes };
  },
  // The submit path behind the editor's form. It owns every write a save makes
  // And returns what happened, so the screen can decide where to land without
  // Repeating any of it.
  saveNoteDraft = async function saveNoteDraft(
    input: SaveNoteDraftInput,
  ): Promise<SaveNoteDraftResult> {
    const saved = await writeSavedNote(input);
    return finishSavedNote(input, saved);
  },
  noteFormModule = {
    NOTE_FIELD_LABELS,
    NOTE_TEXT_FIELD_NAMES,
    buildNotePayload,
    emptyNoteForm,
    fieldInputId,
    hasEffectiveImage,
    imageSlots,
    isCollectionId,
    isTextFieldName,
    jsonObjectEntries,
    needsPositionReference: doesNeedPositionReference,
    noteToForm,
    orderNotesAfterSave,
    pickImage,
    pickSlot,
    saveNoteDraft,
    serializeEditorState,
    slotOriginLabel,
    validateNoteDraft,
  };

type TextFieldName = keyof typeof NOTE_FIELD_LABELS;

interface NoteFormState {
  readonly denomination: string;
  readonly issue_date: string;
  readonly catalog_number: string;
  readonly grading_company: string;
  readonly grade: string;
  readonly watermark: string;
  readonly serial: string;
  readonly url: string;
  readonly notes: string;
  readonly owned: boolean;
  readonly tags: readonly string[];
  readonly [field: string]: string | boolean | readonly string[];
}

interface ImageSlot {
  readonly key: string;
  readonly type: ThumbSide;
  readonly variant: ImageVariant;
  readonly label: string;
}

interface NoteDraftImages {
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ThumbSide, boolean>>;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
}

interface EditorState extends NoteDraftImages {
  readonly destinationCollectionId: number | undefined;
  readonly form: NoteFormState;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
}

interface SaveNoteDraftInput {
  readonly destinationCollectionId: number | undefined;
  readonly draft: Readonly<Omit<NoteDraftImages, "currentImages">> & {
    readonly form: NoteFormState;
    readonly scrapeDetails: DomainTypes.JsonValue | undefined;
  };
  readonly isCreateMode: boolean;
  readonly movingToDifferentCollection: boolean;
  readonly noteId: number | string | undefined;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly targetCollectionId: number;
}

interface SaveNoteDraftResult {
  readonly moved: boolean;
  readonly note: DomainTypes.Note;
  readonly reorderedNotes: readonly DomainTypes.Note[] | undefined;
}

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  EditorState,
  ImageSlot,
  NoteDraftImages,
  NoteFormState,
  PositionMode,
  SaveIntent,
  SaveSuccessHandler,
  SaveSuccessResult,
  TextFieldName,
  ThumbSide,
};

export default noteFormModule;
