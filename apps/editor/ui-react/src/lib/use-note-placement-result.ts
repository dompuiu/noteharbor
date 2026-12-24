import type { Dispatch, SetStateAction } from "react";
import noteFormModule, { type PositionMode } from "./note-form";
import type DomainTypes from "../types/domain";
import useNotePlacementHelpersModule from "./use-note-placement-helpers";
import type useNotePlacementStateModule from "./use-note-placement-state";

interface PlacementResultOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly isCreateMode: boolean;
  readonly noteId: number | string | undefined;
  readonly selectedCollectionId: number | undefined;
}

interface PlacementResultState {
  readonly collection: ReturnType<
    typeof useNotePlacementStateModule.usePlacementCollectionState
  >;
  readonly notes: ReturnType<
    typeof useNotePlacementStateModule.useDestinationNotesState
  >;
  readonly position: ReturnType<
    typeof useNotePlacementStateModule.usePlacementPositionState
  >;
}

interface PlacementResultActions {
  readonly handleDestinationCollectionChange: (
    rawCollectionId: string | number,
  ) => void;
  readonly handlePositionModeChange: (mode: PositionMode) => void;
  readonly reset: () => void;
}

interface PlacementTarget {
  readonly captionCollection: DomainTypes.Collection | undefined;
  readonly targetCollection: DomainTypes.Collection | undefined;
  readonly targetCollectionId: number | undefined;
}

interface PlacementPositionResult {
  readonly destinationCollectionId: number | undefined;
  readonly handlePositionModeChange: (mode: PositionMode) => void;
  readonly otherNotes: DomainTypes.Note[];
  readonly positionInvalid: boolean;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly reset: () => void;
  readonly setAllNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly setPositionReferenceId: Dispatch<SetStateAction<number | undefined>>;
  readonly setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
  readonly showCollectionAfterSave: boolean;
}

interface PlacementDestinationStatusResult {
  readonly destinationNotesError: string;
  readonly destinationNotesLoading: boolean;
  readonly handleDestinationCollectionChange: (
    rawCollectionId: string | number,
  ) => void;
  readonly movingToDifferentCollection: boolean;
}

interface PlacementDestinationTargetResult {
  readonly captionCollection: DomainTypes.Collection | undefined;
  readonly destinationDiffers: boolean;
  readonly hasTargetCollection: boolean;
  readonly targetCollection: DomainTypes.Collection | undefined;
  readonly targetCollectionId: number | undefined;
}

const { isCollectionId, needsPositionReference } = noteFormModule,
  { captionCollectionFor } = useNotePlacementHelpersModule,
  isPositionInvalid = function isPositionInvalid(
    position: PlacementResultState["position"],
  ): boolean {
    const positionNeedsReference = needsPositionReference(
      position.positionMode,
    );
    return positionNeedsReference && position.positionReferenceId === undefined;
  },
  deriveOtherNotes = function deriveOtherNotes(
    options: PlacementResultOptions,
    state: PlacementResultState,
  ): DomainTypes.Note[] {
    const positionSourceNotes =
      state.notes.destinationNotesOverride ?? state.collection.allNotes;
    return positionSourceNotes.filter(
      (note) => note.id !== Number(options.noteId),
    );
  },
  resolvePlacementTarget = function resolvePlacementTarget(
    options: PlacementResultOptions,
    state: PlacementResultState,
  ): PlacementTarget {
    const targetCollectionId =
        state.collection.destinationCollectionId ??
        options.selectedCollectionId,
      targetCollection =
        options.collections.find(
          (collection) => collection.id === targetCollectionId,
        ) ?? undefined,
      captionCollection = captionCollectionFor({
        collections: options.collections,
        isCreateMode: options.isCreateMode,
        selectedCollectionId: options.selectedCollectionId,
        targetCollection,
      });
    return { captionCollection, targetCollection, targetCollectionId };
  },
  buildPositionResult = function buildPositionResult(
    options: PlacementResultOptions,
    state: PlacementResultState,
    actions: PlacementResultActions,
  ): PlacementPositionResult {
    return {
      destinationCollectionId: state.collection.destinationCollectionId,
      handlePositionModeChange: actions.handlePositionModeChange,
      otherNotes: deriveOtherNotes(options, state),
      positionInvalid: isPositionInvalid(state.position),
      positionMode: state.position.positionMode,
      positionReferenceId: state.position.positionReferenceId,
      reset: actions.reset,
      setAllNotes: state.collection.setAllNotes,
      setPositionReferenceId: state.position.setPositionReferenceId,
      setShowCollectionAfterSave: state.collection.setShowCollectionAfterSave,
      showCollectionAfterSave: state.collection.showCollectionAfterSave,
    };
  },
  buildDestinationStatusResult = function buildDestinationStatusResult(
    options: PlacementResultOptions,
    state: PlacementResultState,
    actions: PlacementResultActions,
  ): PlacementDestinationStatusResult {
    return {
      destinationNotesError: state.notes.destinationNotesError,
      destinationNotesLoading: state.notes.destinationNotesLoading,
      handleDestinationCollectionChange:
        actions.handleDestinationCollectionChange,
      movingToDifferentCollection:
        !options.isCreateMode &&
        state.collection.destinationCollectionId !==
          options.selectedCollectionId,
    };
  },
  buildDestinationTargetResult = function buildDestinationTargetResult(
    options: PlacementResultOptions,
    target: PlacementTarget,
  ): PlacementDestinationTargetResult {
    return {
      captionCollection: target.captionCollection,
      destinationDiffers:
        target.targetCollectionId !== options.selectedCollectionId,
      hasTargetCollection: isCollectionId(target.targetCollectionId),
      targetCollection: target.targetCollection,
      targetCollectionId: target.targetCollectionId,
    };
  },
  buildPlacementResult = function buildPlacementResult(
    options: PlacementResultOptions,
    state: PlacementResultState,
    actions: PlacementResultActions,
  ): PlacementPositionResult &
    PlacementDestinationStatusResult &
    PlacementDestinationTargetResult {
    const target = resolvePlacementTarget(options, state);
    return {
      ...buildPositionResult(options, state, actions),
      ...buildDestinationStatusResult(options, state, actions),
      ...buildDestinationTargetResult(options, target),
    };
  },
  useNotePlacementResultModule = {
    buildPlacementResult,
  };

export default useNotePlacementResultModule;
