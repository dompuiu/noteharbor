import type {
  EditorState,
  ImageSlot,
  NoteFormState,
  PositionMode,
  TextFieldName,
  ThumbSide,
} from "./note-form-types";
import type DomainTypes from "../types/domain";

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
  compareText = function compareText(left: string, right: string): number {
    return Number(left > right) - Number(left < right);
  },
  collectDeletedSlots = function collectDeletedSlots(
    state: EditorState,
  ): string[] {
    return Object.keys(state.deletedSlots)
      .filter((key) => state.deletedSlots[key] === true)
      .toSorted(compareText);
  },
  collectImages = function collectImages(state: EditorState): string[] {
    return state.currentImages
      .map((image) => `${image.type}:${image.variant}:${image.localPath}`)
      .toSorted(compareText);
  },
  collectPendingImages = function collectPendingImages(
    state: EditorState,
  ): string[] {
    return Object.entries(state.pendingImages)
      .map(
        ([key, file]: readonly [string, LockedFile | undefined]) =>
          `${key}:${file?.name ?? ""}:${file?.size ?? ""}`,
      )
      .toSorted(compareText);
  },
  collectPendingScrapedImages = function collectPendingScrapedImages(
    state: EditorState,
  ): string[] {
    return Object.keys(state.pendingScrapedImages).toSorted(compareText);
  },
  // Everything that makes the form "changed": the text fields and tags plus
  // The parts that are not in `form` (images, scrape results, position, and the
  // Destination Collection). Focus, blur, opening pickers, and async loads
  // Finishing are absent on purpose, so they never arm the unsaved prompt.
  serializeEditorState = function serializeEditorState(
    state: EditorState,
  ): string {
    return JSON.stringify({
      deletedSlots: collectDeletedSlots(state),
      destinationCollectionId: state.destinationCollectionId,
      form: state.form,
      generatedThumbnails: state.generatedThumbnails,
      images: collectImages(state),
      pendingImages: collectPendingImages(state),
      pendingScrapedImages: collectPendingScrapedImages(state),
      positionMode: state.positionMode,
      positionReferenceId: state.positionReferenceId,
      scrapeDetails: state.scrapeDetails,
    });
  },
  noteFormModelModule = {
    NOTE_FIELD_LABELS,
    NOTE_TEXT_FIELD_NAMES,
    deleteFieldForSlot,
    doesNeedPositionReference,
    emptyNoteForm,
    fieldInputId,
    generateFieldForType,
    hasEffectiveImage,
    imageSlots,
    isCollectionId,
    isTextFieldName,
    jsonObjectEntries,
    noteToForm,
    pickImage,
    pickSlot,
    serializeEditorState,
    slotOriginLabel,
  };

export default noteFormModelModule;
