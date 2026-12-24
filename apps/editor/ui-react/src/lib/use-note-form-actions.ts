import type { SaveIntent } from "./note-form";
import type UseNoteFormModelTypes from "./use-note-form-model-types";
import noteFormClipboardModule from "./use-note-form-clipboard";
import noteFormFieldsModule from "./use-note-form-fields";
import noteFormSaveModule from "./use-note-form-save";

type NoteFormSetup = UseNoteFormModelTypes["NoteFormSetupView"];
type NoteFormResourcesView = UseNoteFormModelTypes["NoteFormResourcesView"];
type NoteFormSaveSnapshot = UseNoteFormModelTypes["NoteFormSaveSnapshot"];
type NoteFormHandlers = UseNoteFormModelTypes["NoteFormHandlers"];
type NoteFormSaveSourceOptions =
  UseNoteFormModelTypes["NoteFormSaveSourceOptions"];
type NoteFormSaveControlOptions =
  UseNoteFormModelTypes["NoteFormSaveControlOptions"];

const { createNoteFormClipboard } = noteFormClipboardModule,
  { createNoteFormFields } = noteFormFieldsModule,
  { createNoteFormSave } = noteFormSaveModule,
  createClipboardOptions = function createClipboardOptions(
    setup: NoteFormSetup,
    images: NoteFormResourcesView["images"],
    scrape: NoteFormResourcesView["scrape"],
  ): Parameters<typeof createNoteFormClipboard>[0] {
    return {
      form: setup.form,
      images,
      scrape,
      selectedCollectionId: setup.selectedCollectionId,
      setError: setup.setError,
      setForm: setup.setForm,
    };
  },
  createCopyNoteDetailsHandler = function createCopyNoteDetailsHandler(
    setup: NoteFormSetup,
    copyNoteDetails: (
      formElement: LockedHTMLFormElement | null,
    ) => Promise<void>,
  ): () => Promise<void> {
    return async function handleCopyNoteDetails(): Promise<void> {
      await copyNoteDetails(setup.formElementReference.current);
    };
  },
  createClipboardHandlers = function createClipboardHandlers(
    setup: NoteFormSetup,
    resources: NoteFormResourcesView,
  ): Pick<
    NoteFormHandlers,
    "handleCopyNoteDetails" | "handlePasteNoteDetails"
  > {
    const { copyNoteDetails, handlePasteNoteDetails } = createNoteFormClipboard(
      createClipboardOptions(setup, resources.images, resources.scrape),
    );
    return {
      handleCopyNoteDetails: createCopyNoteDetailsHandler(
        setup,
        copyNoteDetails,
      ),
      handlePasteNoteDetails,
    };
  },
  createFieldHandlers = function createFieldHandlers(
    setup: NoteFormSetup,
    resources: NoteFormResourcesView,
  ): Pick<
    NoteFormHandlers,
    "handleFieldChange" | "handleOwnedChange" | "handleTagsChange"
  > {
    return createNoteFormFields({
      scrape: resources.scrape,
      setForm: setup.setForm,
    });
  },
  createSaveSourceOptions = function createSaveSourceOptions(
    setup: NoteFormSetup,
    resources: NoteFormResourcesView,
  ): NoteFormSaveSourceOptions {
    const { images, placement, scrape } = resources;
    return {
      collections: setup.collections,
      form: setup.form,
      images,
      isCreateMode: setup.isCreateMode,
      noteId: setup.noteId,
      placement,
      scrape,
    };
  },
  createSaveControlOptions = function createSaveControlOptions(
    setup: NoteFormSetup,
    snapshot: NoteFormSaveSnapshot,
  ): NoteFormSaveControlOptions {
    return {
      editorSnapshot: snapshot.editorSnapshot,
      navigate: setup.navigate,
      onSaveSuccess: setup.onSaveSuccess,
      selectedCollectionId: setup.selectedCollectionId,
      setBaselineSignature: snapshot.dirtyState.setBaselineSignature,
      setCollectionNoteCount: setup.setCollectionNoteCount,
      setError: setup.setError,
      setSaveAnnouncement: setup.setSaveAnnouncement,
      setSaving: setup.setSaving,
    };
  },
  createSaveSubmitHandler = function createSaveSubmitHandler(
    submitNoteForm: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
      getSaveIntent: () => SaveIntent,
    ) => Promise<void>,
    saveIntentReference: NoteFormSetup["saveIntentReference"],
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => Promise<void> {
    return async function handleSubmit(
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ): Promise<void> {
      await submitNoteForm(
        event,
        (): SaveIntent => saveIntentReference.current,
      );
    };
  },
  createSaveIntentHandler = function createSaveIntentHandler(
    saveIntentReference: NoteFormSetup["saveIntentReference"],
  ): (intent: SaveIntent) => void {
    return function setSaveIntent(intent: SaveIntent): void {
      Reflect.set(saveIntentReference, "current", intent);
    };
  },
  createSaveHandlers = function createSaveHandlers(
    setup: NoteFormSetup,
    resources: NoteFormResourcesView,
    snapshot: NoteFormSaveSnapshot,
  ): Pick<NoteFormHandlers, "handleSubmit" | "setSaveIntent"> {
    const { handleSubmit } = createNoteFormSave({
      ...createSaveSourceOptions(setup, resources),
      ...createSaveControlOptions(setup, snapshot),
    });
    return {
      handleSubmit: createSaveSubmitHandler(
        handleSubmit,
        setup.saveIntentReference,
      ),
      setSaveIntent: createSaveIntentHandler(setup.saveIntentReference),
    };
  },
  useNoteFormHandlers = function useNoteFormHandlers(
    setup: NoteFormSetup,
    resources: NoteFormResourcesView,
    snapshot: NoteFormSaveSnapshot,
  ): NoteFormHandlers {
    return {
      ...createClipboardHandlers(setup, resources),
      ...createFieldHandlers(setup, resources),
      ...createSaveHandlers(setup, resources, snapshot),
    };
  },
  noteFormActionsModule = {
    useNoteFormHandlers,
  };

export default noteFormActionsModule;
