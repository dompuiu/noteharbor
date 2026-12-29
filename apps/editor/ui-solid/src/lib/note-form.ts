/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, import/no-anonymous-default-export, import/no-named-export, typescript/explicit-function-return-type, typescript/explicit-module-boundary-types, typescript/unbound-method, unicorn-js/consistent-boolean-name, unicorn-js/no-computed-property-existence-check -- Note form model, payload, save, and landing live beside their public types. */
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import routesModule from "./routes";

type PositionMode = "keep" | "start" | "end" | "before" | "after";
type ThumbSide = "front" | "back";
type ImageVariant = "full" | "thumbnail";
type SaveIntent = "stay" | "return";
type TextFieldName =
  | "catalog_number"
  | "denomination"
  | "grade"
  | "grading_company"
  | "issue_date"
  | "notes"
  | "serial"
  | "url"
  | "watermark";

interface SaveSuccessResult {
  readonly collection?: DomainTypes.Collection;
  readonly intent: SaveIntent;
  readonly message?: string;
  readonly note: DomainTypes.Note;
  readonly reorderedNotes?: readonly DomainTypes.Note[];
}

type SaveSuccessHandler = (result: SaveSuccessResult) => void;

interface NoteFormState {
  readonly catalog_number: string;
  readonly denomination: string;
  readonly grade: string;
  readonly grading_company: string;
  readonly issue_date: string;
  readonly notes: string;
  readonly owned: boolean;
  readonly serial: string;
  readonly tags: readonly string[];
  readonly url: string;
  readonly watermark: string;
  readonly [field: string]: string | boolean | readonly string[];
}

interface ImageSlot {
  readonly key: string;
  readonly label: string;
  readonly type: ThumbSide;
  readonly variant: ImageVariant;
}

interface NoteDraftImages {
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ThumbSide, boolean>>;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
}

interface EditorState extends NoteDraftImages {
  readonly currentImages: readonly DomainTypes.ImageRecord[];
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

interface NavigateOptions {
  readonly replace?: boolean;
  readonly state?: unknown;
}

type NavigateFunction = (to: string, options?: NavigateOptions) => void;

const { createNote, getNotes, moveNote, reorderNotes, updateNote } = apiModule,
  isCollectionId = function isCollectionId(
    valueSolid: number | undefined,
  ): valueSolid is number {
    return Number.isInteger(valueSolid);
  },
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
  textFieldNameSetSolid = new Set<string>(NOTE_TEXT_FIELD_NAMES),
  emptyNoteFormSolid: NoteFormState = {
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
  imageSlotsSolid: readonly ImageSlot[] = [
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
  isTextFieldNameSolid = function isTextFieldNameSolid(
    nameSolid: string,
  ): nameSolid is TextFieldName {
    return textFieldNameSetSolid.has(nameSolid);
  },
  isNeedsPositionReferenceSolid = function isNeedsPositionReferenceSolid(
    modeSolid: PositionMode,
  ): boolean {
    return modeSolid === "before" || modeSolid === "after";
  },
  fieldInputIdSolid = function fieldInputIdSolid(nameSolid: string): string {
    return `edit-note-${nameSolid}`;
  },
  jsonObjectEntriesSolid = function jsonObjectEntriesSolid(
    valueSolid: DomainTypes.JsonValue | undefined,
  ): readonly (readonly [string, DomainTypes.JsonValue])[] {
    if (
      valueSolid === null ||
      valueSolid === undefined ||
      typeof valueSolid !== "object" ||
      Array.isArray(valueSolid)
    ) {
      return [];
    }
    return Object.entries(valueSolid);
  },
  noteToFormSolid = function noteToFormSolid(
    noteSolid: DomainTypes.Note,
  ): NoteFormState {
    return {
      catalog_number: noteSolid.catalog_number ?? "",
      denomination: noteSolid.denomination ?? "",
      grade: noteSolid.grade ?? "",
      grading_company: noteSolid.grading_company ?? "",
      issue_date: noteSolid.issue_date ?? "",
      notes: noteSolid.notes ?? "",
      owned: noteSolid.owned,
      serial: noteSolid.serial ?? "",
      tags: noteSolid.tags.map((tagSolid) => tagSolid.name),
      url: noteSolid.url ?? "",
      watermark: noteSolid.watermark ?? "",
    };
  },
  pickImageSolid = function pickImageSolid(
    imagesSolid: readonly DomainTypes.ImageRecord[],
    typeSolid: string,
    variantSolid: string,
  ): DomainTypes.ImageRecord | undefined {
    return imagesSolid.find(
      (imageSolid) =>
        imageSolid.type === typeSolid && imageSolid.variant === variantSolid,
    );
  },
  pickSlotSolid = function pickSlotSolid(
    slotsSolid: readonly ImageSlot[],
    typeSolid: string,
    variantSolid: string,
  ): ImageSlot | undefined {
    return slotsSolid.find(
      (slotSolid) =>
        slotSolid.type === typeSolid && slotSolid.variant === variantSolid,
    );
  },
  hasEffectiveImageSolid = function hasEffectiveImageSolid(optionsSolid: {
    readonly currentImage: DomainTypes.ImageRecord | undefined;
    readonly isDeleted: boolean;
    readonly pendingImage: LockedFile | undefined;
  }): boolean {
    if (optionsSolid.pendingImage) {
      return true;
    }
    return Boolean(optionsSolid.currentImage) && !optionsSolid.isDeleted;
  },
  deleteFieldForSlotSolid = function deleteFieldForSlotSolid(
    slotSolid: ImageSlot,
  ): string {
    return `delete_image_${slotSolid.type}_${slotSolid.variant}`;
  },
  generateFieldForTypeSolid = function generateFieldForTypeSolid(
    typeSolid: ThumbSide,
  ): string {
    return `generate_image_${typeSolid}_thumbnail_from_full`;
  },
  slotOriginLabelSolid = function slotOriginLabelSolid(
    originSolid: string | undefined,
  ): string {
    if (originSolid === "scraped") {
      return "Scraped";
    }
    if (originSolid === "generated") {
      return "Generated";
    }
    if (originSolid === "uploaded") {
      return "Uploaded";
    }
    return "";
  },
  compareTextSolid = function compareTextSolid(
    leftSolid: string,
    rightSolid: string,
  ): number {
    return Number(leftSolid > rightSolid) - Number(leftSolid < rightSolid);
  },
  collectDeletedSlotsSolid = function collectDeletedSlotsSolid(
    stateSolid: EditorState,
  ): string[] {
    return Object.keys(stateSolid.deletedSlots)
      .filter((key) => stateSolid.deletedSlots[key] === true)
      .toSorted(compareTextSolid);
  },
  collectImagesSolid = function collectImagesSolid(
    stateSolid: EditorState,
  ): string[] {
    return stateSolid.currentImages
      .map(
        (imageSolid) =>
          `${imageSolid.type}:${imageSolid.variant}:${imageSolid.localPath}`,
      )
      .toSorted(compareTextSolid);
  },
  collectPendingImagesSolid = function collectPendingImagesSolid(
    stateSolid: EditorState,
  ): string[] {
    return Object.entries(stateSolid.pendingImages)
      .map(
        ([key, file]: readonly [string, LockedFile | undefined]) =>
          `${key}:${file?.name ?? ""}:${file?.size ?? ""}`,
      )
      .toSorted(compareTextSolid);
  },
  collectPendingScrapedImagesSolid = function collectPendingScrapedImagesSolid(
    stateSolid: EditorState,
  ): string[] {
    return Object.keys(stateSolid.pendingScrapedImages).toSorted(
      compareTextSolid,
    );
  },
  // Everything that makes the form "changed": the text fields and tags plus
  // The parts that are not in `form` (images, scrape results, position, and the
  // Destination collection). Focus, blur, opening pickers, and async loads
  // Finishing are absent on purpose, so they never arm the unsaved prompt.
  serializeEditorStateSolid = function serializeEditorStateSolid(
    stateSolid: EditorState,
  ): string {
    return JSON.stringify({
      deletedSlots: collectDeletedSlotsSolid(stateSolid),
      destinationCollectionId: stateSolid.destinationCollectionId,
      form: stateSolid.form,
      generatedThumbnails: stateSolid.generatedThumbnails,
      images: collectImagesSolid(stateSolid),
      pendingImages: collectPendingImagesSolid(stateSolid),
      pendingScrapedImages: collectPendingScrapedImagesSolid(stateSolid),
      positionMode: stateSolid.positionMode,
      positionReferenceId: stateSolid.positionReferenceId,
      scrapeDetails: stateSolid.scrapeDetails,
    });
  },
  applyDeletedSlotFieldsSolid = function applyDeletedSlotFieldsSolid(
    payloadSolid: ApiTypes.NoteInput,
    deletedSlotsSolid: Readonly<Record<string, boolean | undefined>>,
  ): void {
    for (const slotSolid of imageSlotsSolid) {
      if (deletedSlotsSolid[slotSolid.key] === true) {
        Reflect.set(payloadSolid, deleteFieldForSlotSolid(slotSolid), true);
      }
    }
  },
  applyPendingScrapedImageFieldsSolid =
    function applyPendingScrapedImageFieldsSolid(
      payloadSolid: ApiTypes.NoteInput,
      pendingImagesSolid: Readonly<Record<string, LockedFile | undefined>>,
      pendingScrapedImagesSolid: Readonly<Record<string, string | undefined>>,
    ): void {
      for (const [key, url] of Object.entries(pendingScrapedImagesSolid)) {
        if (!pendingImagesSolid[key]) {
          Reflect.set(payloadSolid, `${key}_url`, url);
        }
      }
    },
  applyGeneratedThumbnailFieldsSolid =
    function applyGeneratedThumbnailFieldsSolid(
      payloadSolid: ApiTypes.NoteInput,
      generatedThumbnailsSolid: Readonly<Record<ThumbSide, boolean>>,
    ): void {
      const thumbnailSidesSolid: readonly ThumbSide[] = ["front", "back"];
      for (const typeSolid of thumbnailSidesSolid) {
        if (generatedThumbnailsSolid[typeSolid]) {
          Reflect.set(payloadSolid, generateFieldForTypeSolid(typeSolid), true);
        }
      }
    },
  buildNotePayloadSolid = function buildNotePayloadSolid(
    inputSolid: Readonly<Omit<NoteDraftImages, "currentImages">> & {
      readonly form: NoteFormState;
      readonly scrapeDetails: DomainTypes.JsonValue | undefined;
    },
  ): ApiTypes.NoteInput {
    const payloadSolid: ApiTypes.NoteInput = {
      ...inputSolid.form,
      ...inputSolid.pendingImages,
      scraped_data: inputSolid.scrapeDetails,
    };
    applyDeletedSlotFieldsSolid(payloadSolid, inputSolid.deletedSlots);
    applyPendingScrapedImageFieldsSolid(
      payloadSolid,
      inputSolid.pendingImages,
      inputSolid.pendingScrapedImages,
    );
    applyGeneratedThumbnailFieldsSolid(
      payloadSolid,
      inputSolid.generatedThumbnails,
    );
    return payloadSolid;
  },
  validateNoteDraftSolid = function validateNoteDraftSolid(optionsSolid: {
    readonly targetCollectionId: number | undefined;
  }): string | undefined {
    if (!isCollectionId(optionsSolid.targetCollectionId)) {
      return "Select a collection before saving the note.";
    }
    return undefined;
  },
  insertSavedAtSolid = function insertSavedAtSolid(
    withoutSavedSolid: readonly number[],
    savedNoteIdSolid: number,
    insertAtSolid: number,
  ): readonly number[] {
    return [
      ...withoutSavedSolid.slice(0, insertAtSolid),
      savedNoteIdSolid,
      ...withoutSavedSolid.slice(insertAtSolid),
    ];
  },
  resolveReferenceIndexSolid = function resolveReferenceIndexSolid(
    positionReferenceIdSolid: number | undefined,
    withoutSavedSolid: readonly number[],
  ): number {
    if (positionReferenceIdSolid === undefined) {
      return -1;
    }
    return withoutSavedSolid.indexOf(positionReferenceIdSolid);
  },
  insertAfterPositionSolid = function insertAfterPositionSolid(optionsSolid: {
    readonly positionMode: PositionMode;
    readonly positionReferenceId: number | undefined;
    readonly savedNoteId: number;
    readonly withoutSaved: readonly number[];
  }): readonly number[] {
    const referenceIndexSolid = resolveReferenceIndexSolid(
      optionsSolid.positionReferenceId,
      optionsSolid.withoutSaved,
    );
    if (referenceIndexSolid === -1) {
      return insertSavedAtSolid(
        optionsSolid.withoutSaved,
        optionsSolid.savedNoteId,
        optionsSolid.withoutSaved.length,
      );
    }
    if (optionsSolid.positionMode === "before") {
      return insertSavedAtSolid(
        optionsSolid.withoutSaved,
        optionsSolid.savedNoteId,
        referenceIndexSolid,
      );
    }
    return insertSavedAtSolid(
      optionsSolid.withoutSaved,
      optionsSolid.savedNoteId,
      referenceIndexSolid + 1,
    );
  },
  orderedNoteIdsSolid = function orderedNoteIdsSolid(optionsSolid: {
    readonly positionMode: PositionMode;
    readonly positionReferenceId: number | undefined;
    readonly savedNoteId: number;
    readonly withoutSaved: readonly number[];
  }): readonly number[] {
    if (optionsSolid.positionMode === "start") {
      return [optionsSolid.savedNoteId, ...optionsSolid.withoutSaved];
    }
    if (optionsSolid.positionMode === "end") {
      return [...optionsSolid.withoutSaved, optionsSolid.savedNoteId];
    }
    return insertAfterPositionSolid(optionsSolid);
  },
  filterOtherNoteIdsSolid = function filterOtherNoteIdsSolid(
    notes: readonly DomainTypes.Note[],
    savedNoteIdSolid: number,
  ): number[] {
    return notes
      .filter((noteSolid) => noteSolid.id !== savedNoteIdSolid)
      .map((noteSolid) => noteSolid.id);
  },
  // Re-fetch to avoid using a stale snapshot from form-open time.
  orderNotesAfterSaveSolid =
    async function orderNotesAfterSaveSolid(optionsSolid: {
      readonly collectionId: number;
      readonly positionMode: PositionMode;
      readonly positionReferenceId: number | undefined;
      readonly savedNoteId: number;
    }): Promise<readonly DomainTypes.Note[] | undefined> {
      if (optionsSolid.positionMode === "keep") {
        return undefined;
      }
      const { notes: freshNotes } = await getNotes(optionsSolid.collectionId),
        withoutSavedSolid = filterOtherNoteIdsSolid(
          freshNotes,
          optionsSolid.savedNoteId,
        ),
        nextOrderSolid = orderedNoteIdsSolid({
          positionMode: optionsSolid.positionMode,
          positionReferenceId: optionsSolid.positionReferenceId,
          savedNoteId: optionsSolid.savedNoteId,
          withoutSaved: withoutSavedSolid,
        }),
        resultSolid = await reorderNotes(
          nextOrderSolid,
          optionsSolid.collectionId,
        );
      return resultSolid.notes;
    },
  writeSavedNoteSolid = async function writeSavedNoteSolid(optionsSolid: {
    readonly draft: SaveNoteDraftInput["draft"];
    readonly isCreateMode: boolean;
    readonly noteId: SaveNoteDraftInput["noteId"];
    readonly selectedCollectionId: number | undefined;
    readonly targetCollectionId: number;
  }): Promise<ApiTypes.NotePayload> {
    const payloadSolid = buildNotePayloadSolid(optionsSolid.draft);
    if (optionsSolid.isCreateMode) {
      return createNote(payloadSolid, optionsSolid.targetCollectionId);
    }
    return updateNote(
      Number(optionsSolid.noteId),
      payloadSolid,
      optionsSolid.selectedCollectionId,
    );
  },
  requireMoveCollectionsSolid = function requireMoveCollectionsSolid(
    selectedCollectionId: number | undefined,
    destinationCollectionId: number | undefined,
  ): {
    readonly destinationCollectionId: number;
    readonly selectedCollectionId: number;
  } {
    if (
      selectedCollectionId === undefined ||
      destinationCollectionId === undefined
    ) {
      throw new Error("Select a collection before saving the note.");
    }
    return { destinationCollectionId, selectedCollectionId };
  },
  moveSavedNoteSolid = async function moveSavedNoteSolid(
    inputSolid: SaveNoteDraftInput,
    savedNoteIdSolid: number,
  ): Promise<SaveNoteDraftResult> {
    const { destinationCollectionId, selectedCollectionId } =
        requireMoveCollectionsSolid(
          inputSolid.selectedCollectionId,
          inputSolid.destinationCollectionId,
        ),
      movedSolid = await moveNote({
        collectionId: selectedCollectionId,
        id: savedNoteIdSolid,
        position: {
          mode: inputSolid.positionMode,
          referenceId: inputSolid.positionReferenceId,
        },
        targetCollectionId: destinationCollectionId,
      });
    return { moved: true, note: movedSolid.note, reorderedNotes: undefined };
  },
  finishSavedNoteSolid = async function finishSavedNoteSolid(
    inputSolid: SaveNoteDraftInput,
    savedSolid: ApiTypes.NotePayload,
  ): Promise<SaveNoteDraftResult> {
    if (!inputSolid.isCreateMode && inputSolid.movingToDifferentCollection) {
      return moveSavedNoteSolid(inputSolid, savedSolid.note.id);
    }
    const reorderedNotesSolid = await orderNotesAfterSaveSolid({
      collectionId: inputSolid.targetCollectionId,
      positionMode: inputSolid.positionMode,
      positionReferenceId: inputSolid.positionReferenceId,
      savedNoteId: savedSolid.note.id,
    });
    return {
      moved: false,
      note: savedSolid.note,
      reorderedNotes: reorderedNotesSolid,
    };
  },
  saveNoteDraftSolid = async function saveNoteDraftSolid(
    inputSolid: SaveNoteDraftInput,
  ): Promise<SaveNoteDraftResult> {
    const savedSolid = await writeSavedNoteSolid(inputSolid);
    return finishSavedNoteSolid(inputSolid, savedSolid);
  },
  collectionCancelHrefSolid = function collectionCancelHrefSolid(
    selectedCollectionId: number | undefined,
  ): string {
    if (isCollectionId(selectedCollectionId)) {
      return routesModule.CATALOG_ROUTES.collection(selectedCollectionId);
    }
    return routesModule.CATALOG_ROUTES.collections;
  },
  isEmptyNoteIdSolid = function isEmptyNoteIdSolid(
    noteIdSolid: number | string | undefined,
  ): boolean {
    if (noteIdSolid === undefined) {
      return true;
    }
    if (typeof noteIdSolid === "number") {
      return noteIdSolid === 0;
    }
    return noteIdSolid.length === 0;
  },
  loadTagsDataSolid = async function loadTagsDataSolid(
    selectedCollectionId: number | undefined,
    isSourceCollectionSelectedSolid: boolean,
  ): Promise<ApiTypes.TagsPayload> {
    if (isSourceCollectionSelectedSolid) {
      return apiModule.getTags(selectedCollectionId);
    }
    return { tags: [] };
  },
  loadNotesDataSolid = async function loadNotesDataSolid(
    selectedCollectionId: number | undefined,
    isSourceCollectionSelectedSolid: boolean,
  ): Promise<ApiTypes.NotesPayload> {
    if (isSourceCollectionSelectedSolid) {
      return getNotes(selectedCollectionId);
    }
    return { notes: [] };
  },
  fetchEditorNoteSolid = async function fetchEditorNoteSolid(
    noteIdSolid: number | string | undefined,
    selectedCollectionId: number | undefined,
  ): Promise<ApiTypes.NotePayload | undefined> {
    if (isEmptyNoteIdSolid(noteIdSolid)) {
      return undefined;
    }
    return apiModule.getNote(Number(noteIdSolid), selectedCollectionId);
  },
  loadEditorDataSolid = async function loadEditorDataSolid(optionsSolid: {
    readonly noteId: number | string | undefined;
    readonly selectedCollectionId: number | undefined;
    readonly sourceCollectionSelected: boolean;
  }): Promise<
    readonly [
      ApiTypes.NotePayload | undefined,
      ApiTypes.TagsPayload,
      ApiTypes.NotesPayload,
    ]
  > {
    const tagsPromiseSolid = loadTagsDataSolid(
        optionsSolid.selectedCollectionId,
        optionsSolid.sourceCollectionSelected,
      ),
      notesPromiseSolid = loadNotesDataSolid(
        optionsSolid.selectedCollectionId,
        optionsSolid.sourceCollectionSelected,
      );
    return Promise.all([
      fetchEditorNoteSolid(
        optionsSolid.noteId,
        optionsSolid.selectedCollectionId,
      ),
      tagsPromiseSolid,
      notesPromiseSolid,
    ]);
  },
  baselineForSolid = function baselineForSolid(
    isLoadingSolid: boolean,
    currentSignatureSolid: string,
  ): string | undefined {
    if (isLoadingSolid) {
      return undefined;
    }
    return currentSignatureSolid;
  },
  pastedDetailsTextSolid = function pastedDetailsTextSolid(
    detailsSolid: Readonly<Record<string, string | readonly string[]>>,
    nameSolid: TextFieldName,
  ): string {
    const valueSolid = detailsSolid[nameSolid];
    if (Array.isArray(valueSolid)) {
      return valueSolid.join(", ");
    }
    return String(valueSolid);
  },
  pastedTagsFromSolid = function pastedTagsFromSolid(
    detailsSolid: Readonly<Record<string, string | readonly string[]>>,
  ): readonly string[] {
    const pastedTagsSolid = detailsSolid.tags;
    if (Array.isArray(pastedTagsSolid)) {
      return pastedTagsSolid.filter(
        (tagSolid: unknown): tagSolid is string => typeof tagSolid === "string",
      );
    }
    return [];
  },
  pastedFieldsFromSolid = function pastedFieldsFromSolid(
    detailsSolid: Readonly<Record<string, string | readonly string[]>>,
  ): Record<string, string> {
    return Object.fromEntries(
      NOTE_TEXT_FIELD_NAMES.map((nameSolid) => {
        const returnValueSolid: [string, string] = [
          nameSolid,
          pastedDetailsTextSolid(detailsSolid, nameSolid),
        ];
        return returnValueSolid;
      }),
    );
  },
  createNoteFormLandingSolid =
    function createNoteFormLandingSolid(optionsSolid: {
      readonly collections: readonly DomainTypes.Collection[];
      readonly navigate: NavigateFunction;
      readonly onSaveSuccess: SaveSuccessHandler | undefined;
      readonly placement: { readonly showCollectionAfterSave: boolean };
      readonly selectedCollectionId: number | undefined;
      readonly setCollectionNoteCount: (
        collectionId: number,
        noteCount: number,
      ) => void;
    }) {
      const findCollectionSolid = function findCollectionSolid(
          collectionIdSolid: number,
        ): DomainTypes.Collection | undefined {
          return optionsSolid.collections.find(
            (entrySolid) => entrySolid.id === collectionIdSolid,
          );
        },
        incrementDestinationSolid = function incrementDestinationSolid(
          collectionIdSolid: number,
        ): void {
          const destinationSolid = findCollectionSolid(collectionIdSolid);
          if (destinationSolid) {
            optionsSolid.setCollectionNoteCount(
              collectionIdSolid,
              destinationSolid.note_count + 1,
            );
          }
        },
        reportLandedCountsSolid = function reportLandedCountsSolid(
          collectionIdSolid: number,
          isRemovingSolid: boolean,
        ): void {
          if (typeof optionsSolid.setCollectionNoteCount !== "function") {
            return;
          }
          if (
            isRemovingSolid &&
            optionsSolid.selectedCollectionId !== undefined
          ) {
            const sourceSolid = findCollectionSolid(
              optionsSolid.selectedCollectionId,
            );
            if (sourceSolid) {
              optionsSolid.setCollectionNoteCount(
                optionsSolid.selectedCollectionId,
                Math.max(0, sourceSolid.note_count - 1),
              );
            }
          }
          incrementDestinationSolid(collectionIdSolid);
        },
        landInCollectionSolid = function landInCollectionSolid(inputSolid: {
          readonly collection: DomainTypes.Collection | undefined;
          readonly collectionId: number;
          readonly intent: SaveIntent;
          readonly message: string;
          readonly note: DomainTypes.Note;
          readonly removing?: boolean;
        }): void {
          reportLandedCountsSolid(
            inputSolid.collectionId,
            inputSolid.removing ?? false,
          );
          if (optionsSolid.placement.showCollectionAfterSave) {
            optionsSolid.navigate(
              routesModule.CATALOG_ROUTES.collection(inputSolid.collectionId),
              {
                state: {
                  highlightNoteIds: [inputSolid.note.id],
                  toast: inputSolid.message,
                },
              },
            );
            return;
          }
          if (optionsSolid.onSaveSuccess) {
            optionsSolid.onSaveSuccess({
              collection: inputSolid.collection,
              intent: inputSolid.intent,
              message: inputSolid.message,
              note: inputSolid.note,
            });
            return;
          }
          optionsSolid.navigate(
            routesModule.CATALOG_ROUTES.collection(inputSolid.collectionId),
          );
        },
        navigateAfterSaveSolid = function navigateAfterSaveSolid(): void {
          if (isCollectionId(optionsSolid.selectedCollectionId)) {
            optionsSolid.navigate(
              routesModule.CATALOG_ROUTES.collection(
                optionsSolid.selectedCollectionId,
              ),
            );
            return;
          }
          optionsSolid.navigate(routesModule.CATALOG_ROUTES.collections);
        };
      return {
        landInCollection: landInCollectionSolid,
        navigateAfterSave: navigateAfterSaveSolid,
      };
    };

export type {
  ImageSlot,
  NoteFormState,
  PositionMode,
  SaveIntent,
  SaveSuccessHandler,
  SaveSuccessResult,
  TextFieldName,
  ThumbSide,
};
export default {
  NOTE_FIELD_LABELS,
  NOTE_TEXT_FIELD_NAMES,
  baselineFor: baselineForSolid,
  buildNotePayload: buildNotePayloadSolid,
  collectionCancelHref: collectionCancelHrefSolid,
  createNoteFormLanding: createNoteFormLandingSolid,
  emptyNoteForm: emptyNoteFormSolid,
  fieldInputId: fieldInputIdSolid,
  hasEffectiveImage: hasEffectiveImageSolid,
  imageSlots: imageSlotsSolid,
  isCollectionId,
  isEmptyNoteId: isEmptyNoteIdSolid,
  isTextFieldName: isTextFieldNameSolid,
  jsonObjectEntries: jsonObjectEntriesSolid,
  loadEditorData: loadEditorDataSolid,
  needsPositionReference: isNeedsPositionReferenceSolid,
  noteToForm: noteToFormSolid,
  orderNotesAfterSave: orderNotesAfterSaveSolid,
  pastedFieldsFrom: pastedFieldsFromSolid,
  pastedTagsFrom: pastedTagsFromSolid,
  pickImage: pickImageSolid,
  pickSlot: pickSlotSolid,
  saveNoteDraft: saveNoteDraftSolid,
  serializeEditorState: serializeEditorStateSolid,
  slotOriginLabel: slotOriginLabelSolid,
  validateNoteDraft: validateNoteDraftSolid,
};
