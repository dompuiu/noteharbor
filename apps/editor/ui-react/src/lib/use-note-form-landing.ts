import noteFormModule, {
  type SaveIntent,
  type SaveSuccessHandler,
} from "./note-form";
import type DomainTypes from "../types/domain";
import routesModule from "./routes";
import type { useNavigate } from "react-router-dom";

interface NoteFormLandingOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly onSaveSuccess: SaveSuccessHandler | undefined;
  readonly placement: { readonly showCollectionAfterSave: boolean };
  readonly selectedCollectionId: number | undefined;
  readonly setCollectionNoteCount: (
    collectionId: number,
    noteCount: number,
  ) => void;
}

interface LandInCollectionInput {
  readonly collection: DomainTypes.Collection | undefined;
  readonly collectionId: number;
  readonly intent: SaveIntent;
  readonly message: string;
  readonly note: DomainTypes.Note;
  readonly removing?: boolean;
}

interface NoteFormLandingHandlers {
  readonly landInCollection: (input: LandInCollectionInput) => void;
  readonly navigateAfterSave: () => void;
}

const { isCollectionId } = noteFormModule,
  { CATALOG_ROUTES } = routesModule,
  createNoteFormLanding = function createNoteFormLanding({
    collections,
    navigate,
    onSaveSuccess,
    placement,
    selectedCollectionId,
    setCollectionNoteCount,
  }: NoteFormLandingOptions): NoteFormLandingHandlers {
    const decrementSourceCollectionCount =
        function decrementSourceCollectionCount(
          sourceCollectionId: number,
        ): void {
          if (typeof setCollectionNoteCount !== "function") {
            return;
          }

          const source =
            collections.find((entry) => entry.id === sourceCollectionId) ??
            undefined;

          if (source) {
            setCollectionNoteCount(
              sourceCollectionId,
              Math.max(0, source.note_count - 1),
            );
          }
        },
      incrementDestinationCollectionCount =
        function incrementDestinationCollectionCount(
          collectionId: number,
        ): void {
          if (typeof setCollectionNoteCount !== "function") {
            return;
          }

          const destination =
            collections.find((entry) => entry.id === collectionId) ?? undefined;

          if (destination) {
            setCollectionNoteCount(collectionId, destination.note_count + 1);
          }
        },
      reportLandedCounts = function reportLandedCounts(
        collectionId: number,
        { removing }: { readonly removing: boolean },
      ): void {
        if (typeof setCollectionNoteCount !== "function") {
          return;
        }

        const sourceCollectionId = selectedCollectionId;

        if (removing && sourceCollectionId !== undefined) {
          decrementSourceCollectionCount(sourceCollectionId);
        }

        incrementDestinationCollectionCount(collectionId);
      },
      // Landing in another collection: the default is to show it there, while the
      // Checkbox's opt-out reports the change here. The edit-move and
      // Create-into-another paths both end here, so the two cannot drift.
      // A cross-collection save leaves the rail behind: with "show after" on, this
      // Screen navigates away before the source table can report the note leaving,
      // And the showcase editor's table knows nothing about either collection.
      // One note is worth one either way, so the rows move by one from the counts
      // The rail already carries. The destination's own table confirms the exact
      // Number when it loads.
      landInCollection = function landInCollection({
        collection,
        collectionId,
        intent,
        message,
        note,
        removing = false,
      }: LandInCollectionInput): void {
        reportLandedCounts(collectionId, { removing });

        if (placement.showCollectionAfterSave) {
          void navigate(CATALOG_ROUTES.collection(collectionId), {
            state: { highlightNoteIds: [note.id], toast: message },
          });
          return;
        }

        if (onSaveSuccess) {
          onSaveSuccess({
            collection,
            intent,
            message,
            note,
          });
          return;
        }

        void navigate(CATALOG_ROUTES.collection(collectionId));
      },
      navigateAfterSave = function navigateAfterSave(): void {
        if (isCollectionId(selectedCollectionId)) {
          void navigate(CATALOG_ROUTES.collection(selectedCollectionId));
          return;
        }
        void navigate(CATALOG_ROUTES.collections);
      };

    return { landInCollection, navigateAfterSave };
  },
  noteFormLandingModule = {
    createNoteFormLanding,
  };

export default noteFormLandingModule;
