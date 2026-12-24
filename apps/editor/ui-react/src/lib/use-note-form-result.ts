import type UseNoteFormModelTypes from "./use-note-form-model-types";

type NoteFormResultGroups = UseNoteFormModelTypes["NoteFormResultGroups"];

const createNoteFormValueResult = function createNoteFormValueResult(
    groups: NoteFormResultGroups,
  ): UseNoteFormModelTypes["NoteFormValueResult"] {
    const { dirtyState, setup } = groups;
    return {
      cancelHref: setup.cancelHref,
      collections: setup.collections,
      dirty: dirtyState.dirty,
      error: setup.error,
      form: setup.form,
      isCreateMode: setup.isCreateMode,
      loading: setup.loading,
      saveAnnouncement: setup.saveAnnouncement,
      saving: setup.saving,
      suggestions: setup.suggestions,
      tagCloudQuery: setup.tagCloudQuery,
    };
  },
  createNoteFormHandlerResult = function createNoteFormHandlerResult(
    groups: NoteFormResultGroups,
  ): UseNoteFormModelTypes["NoteFormHandlerResult"] {
    const { handlers, setup } = groups;
    return {
      handleCopyNoteDetails: handlers.handleCopyNoteDetails,
      handleFieldChange: handlers.handleFieldChange,
      handleOwnedChange: handlers.handleOwnedChange,
      handlePasteNoteDetails: handlers.handlePasteNoteDetails,
      handleSubmit: handlers.handleSubmit,
      handleTagsChange: handlers.handleTagsChange,
      setSaveIntent: handlers.setSaveIntent,
      setTagCloudQuery: setup.setTagCloudQuery,
    };
  },
  createNoteFormResult = function createNoteFormResult(
    groups: NoteFormResultGroups,
  ): UseNoteFormModelTypes["NoteFormResultBase"] {
    return {
      ...createNoteFormValueResult(groups),
      ...createNoteFormHandlerResult(groups),
    };
  },
  noteFormResultModule = {
    createNoteFormResult,
  };

export default noteFormResultModule;
