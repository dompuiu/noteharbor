import type { Dispatch, SetStateAction } from "react";
import noteFormModule, {
  type NoteFormState,
  type PositionMode,
  type SaveIntent,
  type SaveSuccessHandler,
  type ThumbSide,
} from "./note-form";
import type DomainTypes from "../types/domain";
import errorsModule from "./errors";
import noteFormLandingModule from "./use-note-form-landing";
import type { useNavigate } from "react-router-dom";

interface SaveImages {
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ThumbSide, boolean>>;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
}

interface SaveScrape {
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
}

interface SavePlacement {
  readonly destinationCollectionId: number | undefined;
  readonly destinationDiffers: boolean;
  readonly movingToDifferentCollection: boolean;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly showCollectionAfterSave: boolean;
  readonly targetCollection: DomainTypes.Collection | undefined;
  readonly targetCollectionId: number | undefined;
}

interface NoteFormSaveOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly editorSnapshot: () => string;
  readonly form: NoteFormState;
  readonly images: SaveImages;
  readonly isCreateMode: boolean;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly noteId: number | string | undefined;
  readonly onSaveSuccess: SaveSuccessHandler | undefined;
  readonly placement: SavePlacement;
  readonly scrape: SaveScrape;
  readonly selectedCollectionId: number | undefined;
  readonly setBaselineSignature: Dispatch<SetStateAction<string | undefined>>;
  readonly setCollectionNoteCount: (
    collectionId: number,
    noteCount: number,
  ) => void;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setSaveAnnouncement: Dispatch<SetStateAction<string>>;
  readonly setSaving: Dispatch<SetStateAction<boolean>>;
}

interface CompleteSavedNoteOptions {
  readonly destinationName: string;
  readonly intent: SaveIntent;
  readonly result: Awaited<ReturnType<typeof saveNoteDraft>>;
  readonly targetCollectionId: number;
}

interface CompleteElsewhereCreateOptions {
  readonly destinationName: string;
  readonly intent: SaveIntent;
  readonly result: Awaited<ReturnType<typeof saveNoteDraft>>;
  readonly targetCollectionId: number;
}

type SaveRequest = Parameters<typeof saveNoteDraft>[0];
type SaveDraft = SaveRequest["draft"];
type SaveResult = Awaited<ReturnType<typeof saveNoteDraft>>;

interface SaveContext {
  readonly landing: ReturnType<typeof createNoteFormLanding>;
  readonly options: NoteFormSaveOptions;
}

interface NoteFormSaveHandlers {
  readonly handleSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
    getSaveIntent: () => SaveIntent,
  ) => Promise<void>;
}

const { saveNoteDraft, validateNoteDraft } = noteFormModule,
  { errorMessage } = errorsModule,
  { createNoteFormLanding } = noteFormLandingModule,
  resolveDestinationName = function resolveDestinationName(
    options: NoteFormSaveOptions,
  ): string {
    return options.placement.targetCollection?.name ?? "the collection";
  },
  createSaveDraft = function createSaveDraft(
    options: NoteFormSaveOptions,
  ): SaveDraft {
    const { images, scrape } = options;
    return {
      deletedSlots: images.deletedSlots,
      form: options.form,
      generatedThumbnails: images.generatedThumbnails,
      pendingImages: images.pendingImages,
      pendingScrapedImages: images.pendingScrapedImages,
      scrapeDetails: scrape.scrapeDetails,
    };
  },
  createSaveRequest = function createSaveRequest(
    options: NoteFormSaveOptions,
    targetCollectionId: number,
  ): SaveRequest {
    const { placement } = options;
    return {
      destinationCollectionId: placement.destinationCollectionId,
      draft: createSaveDraft(options),
      isCreateMode: options.isCreateMode,
      movingToDifferentCollection: placement.movingToDifferentCollection,
      noteId: options.noteId,
      positionMode: placement.positionMode,
      positionReferenceId: placement.positionReferenceId,
      selectedCollectionId: options.selectedCollectionId,
      targetCollectionId,
    };
  },
  createSaveContext = function createSaveContext(
    options: NoteFormSaveOptions,
  ): SaveContext {
    const { collections, navigate, onSaveSuccess, placement } = options;
    return {
      landing: createNoteFormLanding({
        collections,
        navigate,
        onSaveSuccess,
        placement,
        selectedCollectionId: options.selectedCollectionId,
        setCollectionNoteCount: options.setCollectionNoteCount,
      }),
      options,
    };
  },
  completeMovedSave = function completeMovedSave(
    context: SaveContext,
    completed: CompleteSavedNoteOptions,
  ): void {
    const { placement } = context.options;
    if (placement.destinationCollectionId === undefined) {
      context.options.setError("Select a collection before saving the note.");
      return;
    }

    context.landing.landInCollection({
      collection: placement.targetCollection,
      collectionId: placement.destinationCollectionId,
      intent: completed.intent,
      message: `Moved to ${completed.destinationName}.`,
      note: completed.result.note,
      removing: true,
    });
  },
  completeElsewhereCreate = function completeElsewhereCreate(
    context: SaveContext,
    completed: CompleteElsewhereCreateOptions,
  ): void {
    context.landing.landInCollection({
      collection: context.options.placement.targetCollection,
      collectionId: completed.targetCollectionId,
      intent: completed.intent,
      message: `Note added to ${completed.destinationName}.`,
      note: completed.result.note,
    });
  },
  completeSaveSuccess = function completeSaveSuccess(
    context: SaveContext,
    intent: SaveIntent,
    result: SaveResult,
  ): void {
    const { options } = context;
    if (!options.onSaveSuccess) {
      context.landing.navigateAfterSave();
      return;
    }
    options.onSaveSuccess({
      intent,
      note: result.note,
      reorderedNotes: result.reorderedNotes,
    });
    // Staying on an edited Note needs its own live-region announcement.
    if (intent === "stay" && !options.isCreateMode) {
      options.setSaveAnnouncement("Note saved.");
    }
  },
  markBaselineAfterEdit = function markBaselineAfterEdit(
    context: SaveContext,
  ): void {
    if (!context.options.isCreateMode) {
      context.options.setBaselineSignature(context.options.editorSnapshot());
    }
  },
  completeSavedNote = function completeSavedNote(
    context: SaveContext,
    completed: CompleteSavedNoteOptions,
  ): void {
    if (completed.result.moved) {
      completeMovedSave(context, completed);
      return;
    }
    markBaselineAfterEdit(context);
    if (
      context.options.isCreateMode &&
      context.options.placement.destinationDiffers
    ) {
      completeElsewhereCreate(context, completed);
      return;
    }

    completeSaveSuccess(context, completed.intent, completed.result);
  },
  performNoteSave = async function performNoteSave(
    context: SaveContext,
    targetCollectionId: number,
    getSaveIntent: () => SaveIntent,
  ): Promise<void> {
    const { options } = context,
      result = await saveNoteDraft(
        createSaveRequest(options, targetCollectionId),
      ),
      intent = getSaveIntent();
    completeSavedNote(context, {
      destinationName: resolveDestinationName(options),
      intent,
      result,
      targetCollectionId,
    });
  },
  beginSaving = function beginSaving(options: NoteFormSaveOptions): void {
    options.setSaving(true);
    options.setError("");
    options.setSaveAnnouncement("");
  },
  submitValidatedNote = async function submitValidatedNote(
    context: SaveContext,
    targetCollectionId: number,
    getSaveIntent: () => SaveIntent,
  ): Promise<void> {
    const { options } = context;
    beginSaving(options);
    try {
      await performNoteSave(context, targetCollectionId, getSaveIntent);
    } catch (saveError) {
      options.setError(errorMessage(saveError));
    }
    options.setSaving(false);
  },
  validateSubmitTarget = function validateSubmitTarget(
    options: NoteFormSaveOptions,
  ): number | undefined {
    const { targetCollectionId } = options.placement,
      validationError = validateNoteDraft({ targetCollectionId });
    if (validationError !== undefined && validationError.length > 0) {
      options.setError(validationError);
      return undefined;
    }
    return targetCollectionId;
  },
  handleNoteFormSubmit = async function handleNoteFormSubmit(
    context: SaveContext,
    event: LockedReactFormEvent<LockedHTMLFormElement>,
    getSaveIntent: () => SaveIntent,
  ): Promise<void> {
    event.preventDefault();
    const targetCollectionId = validateSubmitTarget(context.options);
    if (targetCollectionId === undefined) {
      return;
    }
    await submitValidatedNote(context, targetCollectionId, getSaveIntent);
  },
  createNoteFormSave = function createNoteFormSave(
    options: NoteFormSaveOptions,
  ): NoteFormSaveHandlers {
    const context = createSaveContext(options);
    return {
      handleSubmit: async (
        event: LockedReactFormEvent<LockedHTMLFormElement>,
        getSaveIntent: () => SaveIntent,
      ): Promise<void> => {
        await handleNoteFormSubmit(context, event, getSaveIntent);
      },
    };
  },
  noteFormSaveModule = {
    createNoteFormSave,
  };

export default noteFormSaveModule;
