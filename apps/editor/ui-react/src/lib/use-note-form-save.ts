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

interface NoteFormSaveHandlers {
  readonly handleSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
    getSaveIntent: () => SaveIntent,
  ) => Promise<void>;
}

const { saveNoteDraft, validateNoteDraft } = noteFormModule,
  { errorMessage } = errorsModule,
  { createNoteFormLanding } = noteFormLandingModule,
  createNoteFormSave = function createNoteFormSave({
    collections,
    editorSnapshot,
    form,
    images,
    isCreateMode,
    navigate,
    noteId,
    onSaveSuccess,
    placement,
    scrape,
    selectedCollectionId,
    setBaselineSignature,
    setCollectionNoteCount,
    setError,
    setSaveAnnouncement,
    setSaving,
  }: NoteFormSaveOptions): NoteFormSaveHandlers {
    const { landInCollection, navigateAfterSave } = createNoteFormLanding({
        collections,
        navigate,
        onSaveSuccess,
        placement,
        selectedCollectionId,
        setCollectionNoteCount,
      }),
      completeMovedSave = function completeMovedSave(
        destinationName: string,
        intent: SaveIntent,
        result: Awaited<ReturnType<typeof saveNoteDraft>>,
      ): void {
        if (placement.destinationCollectionId === undefined) {
          setError("Select a collection before saving the note.");
          return;
        }

        landInCollection({
          collection: placement.targetCollection,
          collectionId: placement.destinationCollectionId,
          intent,
          message: `Moved to ${destinationName}.`,
          note: result.note,
          removing: true,
        });
      },
      completeElsewhereCreate = function completeElsewhereCreate({
        destinationName,
        intent,
        result,
        targetCollectionId,
      }: CompleteElsewhereCreateOptions): void {
        landInCollection({
          collection: placement.targetCollection,
          collectionId: targetCollectionId,
          intent,
          message: `Note added to ${destinationName}.`,
          note: result.note,
        });
      },
      completeSaveSuccess = function completeSaveSuccess(
        intent: SaveIntent,
        result: Awaited<ReturnType<typeof saveNoteDraft>>,
      ): void {
        if (!onSaveSuccess) {
          navigateAfterSave();
          return;
        }

        onSaveSuccess({
          intent,
          note: result.note,
          reorderedNotes: result.reorderedNotes,
        });
        // Staying on an edited Note leaves no other signal that the save
        // Finished — the button only says it started and the route stays put.
        // A create switches into edit mode (a new route and title), so it
        // Already reports itself; this keeps the live region honest.
        if (intent === "stay" && !isCreateMode) {
          setSaveAnnouncement("Note saved.");
        }
      },
      completeSavedNote = function completeSavedNote({
        destinationName,
        intent,
        result,
        targetCollectionId,
      }: CompleteSavedNoteOptions): void {
        if (result.moved) {
          completeMovedSave(destinationName, intent, result);
          return;
        }

        // Saving an edit keeps the same note loaded, so the snapshot has to be
        // Re-taken here; a create reloads the new note (and re-snapshots on
        // Load) because the overlay switches into edit mode.
        if (!isCreateMode) {
          setBaselineSignature(editorSnapshot());
        }

        // A create can pick another collection: the note was written straight
        // Into it, so the destination is either shown (default) or reported
        // With a toast while the table stays put.
        if (isCreateMode && placement.destinationDiffers) {
          completeElsewhereCreate({
            destinationName,
            intent,
            result,
            targetCollectionId,
          });
          return;
        }

        completeSaveSuccess(intent, result);
      },
      submitValidatedNote = async function submitValidatedNote(
        targetCollectionId: number,
        getSaveIntent: () => SaveIntent,
      ): Promise<void> {
        setSaving(true);
        setError("");
        setSaveAnnouncement("");

        const destinationName =
          placement.targetCollection?.name ?? "the collection";

        try {
          const result = await saveNoteDraft({
              destinationCollectionId: placement.destinationCollectionId,
              draft: {
                deletedSlots: images.deletedSlots,
                form,
                generatedThumbnails: images.generatedThumbnails,
                pendingImages: images.pendingImages,
                pendingScrapedImages: images.pendingScrapedImages,
                scrapeDetails: scrape.scrapeDetails,
              },
              isCreateMode,
              movingToDifferentCollection:
                placement.movingToDifferentCollection,
              noteId,
              positionMode: placement.positionMode,
              positionReferenceId: placement.positionReferenceId,
              selectedCollectionId,
              targetCollectionId,
            }),
            intent = getSaveIntent();
          completeSavedNote({
            destinationName,
            intent,
            result,
            targetCollectionId,
          });
        } catch (saveError) {
          setError(errorMessage(saveError));
        }
        setSaving(false);
      },
      handleSubmit = async function handleSubmit(
        event: LockedReactFormEvent<LockedHTMLFormElement>,
        getSaveIntent: () => SaveIntent,
      ): Promise<void> {
        event.preventDefault();

        const validationError = validateNoteDraft({
          targetCollectionId: placement.targetCollectionId,
        });

        if (validationError !== undefined && validationError.length > 0) {
          setError(validationError);
          return;
        }

        if (placement.targetCollectionId === undefined) {
          return;
        }

        await submitValidatedNote(placement.targetCollectionId, getSaveIntent);
      };

    return { handleSubmit };
  },
  noteFormSaveModule = {
    createNoteFormSave,
  };

export default noteFormSaveModule;
