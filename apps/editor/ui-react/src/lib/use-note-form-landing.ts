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
  findCollection = function findCollection(
    collections: readonly DomainTypes.Collection[],
    collectionId: number,
  ): DomainTypes.Collection | undefined {
    return collections.find((entry) => entry.id === collectionId);
  },
  decrementSourceCollectionCount = function decrementSourceCollectionCount(
    options: NoteFormLandingOptions,
    sourceCollectionId: number,
  ): void {
    const source = findCollection(options.collections, sourceCollectionId);
    if (source) {
      options.setCollectionNoteCount(
        sourceCollectionId,
        Math.max(0, source.note_count - 1),
      );
    }
  },
  incrementDestinationCollectionCount =
    function incrementDestinationCollectionCount(
      options: NoteFormLandingOptions,
      collectionId: number,
    ): void {
      const destination = findCollection(options.collections, collectionId);
      if (destination) {
        options.setCollectionNoteCount(
          collectionId,
          destination.note_count + 1,
        );
      }
    },
  reportLandedCounts = function reportLandedCounts(
    options: NoteFormLandingOptions,
    collectionId: number,
    isRemoving: boolean,
  ): void {
    if (typeof options.setCollectionNoteCount !== "function") {
      return;
    }
    if (isRemoving && options.selectedCollectionId !== undefined) {
      decrementSourceCollectionCount(options, options.selectedCollectionId);
    }
    incrementDestinationCollectionCount(options, collectionId);
  },
  doesSaveSuccessNotify = function doesSaveSuccessNotify(
    options: NoteFormLandingOptions,
    input: LandInCollectionInput,
  ): boolean {
    if (!options.onSaveSuccess) {
      return false;
    }
    options.onSaveSuccess({
      collection: input.collection,
      intent: input.intent,
      message: input.message,
      note: input.note,
    });
    return true;
  },
  completeLanding = function completeLanding(
    options: NoteFormLandingOptions,
    collectionId: number,
    input: LandInCollectionInput,
  ): void {
    if (options.placement.showCollectionAfterSave) {
      void options.navigate(CATALOG_ROUTES.collection(collectionId), {
        state: { highlightNoteIds: [input.note.id], toast: input.message },
      });
      return;
    }
    if (doesSaveSuccessNotify(options, input)) {
      return;
    }
    void options.navigate(CATALOG_ROUTES.collection(collectionId));
  },
  createLandInCollection = function createLandInCollection(
    options: NoteFormLandingOptions,
  ): (input: LandInCollectionInput) => void {
    return (input: LandInCollectionInput): void => {
      reportLandedCounts(options, input.collectionId, input.removing ?? false);
      completeLanding(options, input.collectionId, input);
    };
  },
  navigateAfterSaveAction = function navigateAfterSaveAction(
    options: NoteFormLandingOptions,
  ): void {
    if (isCollectionId(options.selectedCollectionId)) {
      void options.navigate(
        CATALOG_ROUTES.collection(options.selectedCollectionId),
      );
      return;
    }
    void options.navigate(CATALOG_ROUTES.collections);
  },
  createNoteFormLanding = function createNoteFormLanding(
    options: NoteFormLandingOptions,
  ): NoteFormLandingHandlers {
    return {
      landInCollection: createLandInCollection(options),
      navigateAfterSave: (): void => {
        navigateAfterSaveAction(options);
      },
    };
  },
  noteFormLandingModule = {
    createNoteFormLanding,
  };

export default noteFormLandingModule;
