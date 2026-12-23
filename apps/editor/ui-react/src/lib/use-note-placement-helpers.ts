import type DomainTypes from "../types/domain";
import type { PositionMode } from "./note-form";

const hasPlacementNoteId = function hasPlacementNoteId(
    noteId: number | string | undefined,
  ): boolean {
    if (noteId === undefined) {
      return false;
    }
    if (typeof noteId === "number") {
      return noteId !== 0;
    }
    return noteId.length > 0;
  },
  captionCollectionFor = function captionCollectionFor(options: {
    readonly collections: readonly DomainTypes.Collection[];
    readonly isCreateMode: boolean;
    readonly selectedCollectionId: number | undefined;
    readonly targetCollection: DomainTypes.Collection | undefined;
  }): DomainTypes.Collection | undefined {
    const {
      collections,
      isCreateMode,
      selectedCollectionId,
      targetCollection,
    } = options;
    if (isCreateMode) {
      return targetCollection;
    }
    return (
      collections.find(
        (collection) => collection.id === selectedCollectionId,
      ) ?? undefined
    );
  },
  restoreSameCollectionPlacement =
    function restoreSameCollectionPlacement(options: {
      readonly initialPositionMode: PositionMode;
      readonly isCreateMode: boolean;
      readonly setDestinationNotesError: (message: string) => void;
      readonly setDestinationNotesLoading: (isLoading: boolean) => void;
      readonly setDestinationNotesOverride: (
        notes: readonly DomainTypes.Note[] | undefined,
      ) => void;
    }): PositionMode {
      const {
        initialPositionMode,
        isCreateMode,
        setDestinationNotesError,
        setDestinationNotesLoading,
        setDestinationNotesOverride,
      } = options;

      setDestinationNotesOverride(undefined);
      setDestinationNotesLoading(false);
      setDestinationNotesError("");
      if (isCreateMode) {
        return initialPositionMode;
      }
      return "keep";
    },
  initialPlacementState = function initialPlacementState(
    placementNoteId: number | string | undefined,
    placementInitialPositionMode: PositionMode,
    placementInitialPositionReferenceId: number | undefined,
  ): {
    positionMode: PositionMode;
    positionReferenceId: number | undefined;
  } {
    if (hasPlacementNoteId(placementNoteId)) {
      return { positionMode: "keep", positionReferenceId: undefined };
    }
    return {
      positionMode: placementInitialPositionMode,
      positionReferenceId: placementInitialPositionReferenceId,
    };
  },
  useNotePlacementHelpersModule = {
    captionCollectionFor,
    initialPlacementState,
    restoreSameCollectionPlacement,
  };

export default useNotePlacementHelpersModule;
