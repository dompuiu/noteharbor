import noteFormModelModule from "./note-form-model";
import noteFormPayloadModule from "./note-form-payload";
import noteFormSaveModule from "./note-form-save";

const {
    NOTE_FIELD_LABELS,
    NOTE_TEXT_FIELD_NAMES,
    emptyNoteForm,
    fieldInputId,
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
  } = noteFormModelModule,
  { buildNotePayload, validateNoteDraft } = noteFormPayloadModule,
  { orderNotesAfterSave, saveNoteDraft } = noteFormSaveModule,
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
    needsPositionReference: noteFormModelModule.doesNeedPositionReference,
    noteToForm,
    orderNotesAfterSave,
    pickImage,
    pickSlot,
    saveNoteDraft,
    serializeEditorState,
    slotOriginLabel,
    validateNoteDraft,
  };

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
} from "./note-form-types";

export default noteFormModule;
