"use no memo";

import type DomainTypes from "../types/domain";
import type { PositionMode } from "./note-form";
import useNotePlacementHelpersModule from "./use-note-placement-helpers";
import useNotePlacementLoadModule from "./use-note-placement-load";
import useNotePlacementResultModule from "./use-note-placement-result";
import useNotePlacementStateModule from "./use-note-placement-state";

interface UseNotePlacementOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly initialPositionMode: PositionMode;
  readonly initialPositionReferenceId: number | undefined;
  readonly isCreateMode: boolean;
  readonly noteId: number | string | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly setError: (message: string) => void;
  readonly setSuggestions: (tags: readonly string[]) => void;
}

interface PlacementState {
  readonly collection: ReturnType<
    typeof useNotePlacementStateModule.usePlacementCollectionState
  >;
  readonly notes: ReturnType<
    typeof useNotePlacementStateModule.useDestinationNotesState
  >;
  readonly position: ReturnType<
    typeof useNotePlacementStateModule.usePlacementPositionState
  >;
  readonly request: ReturnType<
    typeof useNotePlacementStateModule.usePlacementRequestState
  >;
}

interface PlacementActions {
  readonly handleDestinationCollectionChange: (
    rawCollectionId: string | number,
  ) => void;
  readonly handlePositionModeChange: (mode: PositionMode) => void;
  readonly reset: () => void;
}

interface LoadDestinationSelection {
  readonly nextCollectionId: number;
  readonly requestId: number;
}

const {
    useDestinationNotesState,
    usePlacementCollectionState,
    usePlacementPositionState,
    usePlacementRequestState,
  } = useNotePlacementStateModule,
  { buildPlacementResult } = useNotePlacementResultModule,
  { initialPlacementState, restoreSameCollectionPlacement } =
    useNotePlacementHelpersModule,
  { loadDestinationCollection } = useNotePlacementLoadModule,
  restoreSameCollectionPosition = function restoreSameCollectionPosition(
    options: UseNotePlacementOptions,
    state: PlacementState,
  ): PositionMode {
    return restoreSameCollectionPlacement({
      initialPositionMode: options.initialPositionMode,
      isCreateMode: options.isCreateMode,
      setDestinationNotesError: state.notes.setDestinationNotesError,
      setDestinationNotesLoading: state.notes.setDestinationNotesLoading,
      setDestinationNotesOverride: state.notes.setDestinationNotesOverride,
    });
  },
  doesRestoreSameCollection = function doesRestoreSameCollection(
    options: UseNotePlacementOptions,
    state: PlacementState,
    nextCollectionId: number,
  ): boolean {
    state.position.setPositionReferenceId(undefined);
    state.position.setPositionMode("end");
    state.collection.setDestinationCollectionId(nextCollectionId);
    if (nextCollectionId !== options.selectedCollectionId) {
      return false;
    }
    state.position.setPositionMode(
      restoreSameCollectionPosition(options, state),
    );
    return true;
  },
  nextDestinationRequestId = function nextDestinationRequestId(
    reference: LockedReferenceObject<number>,
  ): number {
    const requestId = reference.current + 1;
    Reflect.set(reference, "current", requestId);
    return requestId;
  },
  loadNextDestinationCollection = function loadNextDestinationCollection(
    options: UseNotePlacementOptions,
    state: PlacementState,
    selection: LoadDestinationSelection,
  ): void {
    void loadDestinationCollection({
      destinationRequestRef: state.request.destinationRequestReference,
      nextCollectionId: selection.nextCollectionId,
      requestId: selection.requestId,
      setDestinationNotesError: state.notes.setDestinationNotesError,
      setDestinationNotesLoading: state.notes.setDestinationNotesLoading,
      setDestinationNotesOverride: state.notes.setDestinationNotesOverride,
      setError: options.setError,
      setSuggestions: options.setSuggestions,
      sourceCollectionSelected: state.request.sourceCollectionSelected,
    });
  },
  applyDestinationCollectionChange = function applyDestinationCollectionChange(
    options: UseNotePlacementOptions,
    state: PlacementState,
    rawCollectionId: string | number,
  ): void {
    const nextCollectionId = Number(rawCollectionId),
      requestId = nextDestinationRequestId(
        state.request.destinationRequestReference,
      );
    if (doesRestoreSameCollection(options, state, nextCollectionId)) {
      return;
    }
    // The picker must not fall back to the notes the form started with while
    // The destination's own list loads: those belong to another collection.
    loadNextDestinationCollection(options, state, {
      nextCollectionId,
      requestId,
    });
  },
  createDestinationCollectionChangeHandler =
    function createDestinationCollectionChangeHandler(
      options: UseNotePlacementOptions,
      state: PlacementState,
    ): (rawCollectionId: string | number) => void {
      return function handleDestinationCollectionChange(
        rawCollectionId: string | number,
      ): void {
        applyDestinationCollectionChange(options, state, rawCollectionId);
      };
    },
  createPositionModeChangeHandler = function createPositionModeChangeHandler(
    position: PlacementState["position"],
  ): (mode: PositionMode) => void {
    return function handlePositionModeChange(mode: PositionMode): void {
      position.setPositionMode(mode);
      position.setPositionReferenceId(undefined);
    };
  },
  createResetHandler = function createResetHandler(
    options: UseNotePlacementOptions,
    state: PlacementState,
  ): () => void {
    return function reset(): void {
      const placement = initialPlacementState(
        options.noteId,
        options.initialPositionMode,
        options.initialPositionReferenceId,
      );
      state.position.setPositionMode(placement.positionMode);
      state.position.setPositionReferenceId(placement.positionReferenceId);
      state.collection.setDestinationCollectionId(options.selectedCollectionId);
      state.notes.setDestinationNotesOverride(undefined);
      state.notes.setDestinationNotesLoading(false);
      state.notes.setDestinationNotesError("");
      state.collection.setShowCollectionAfterSave(true);
    };
  },
  createPlacementActions = function createPlacementActions(
    options: UseNotePlacementOptions,
    state: PlacementState,
  ): PlacementActions {
    return {
      handleDestinationCollectionChange:
        createDestinationCollectionChangeHandler(options, state),
      handlePositionModeChange: createPositionModeChangeHandler(state.position),
      reset: createResetHandler(options, state),
    };
  },
  useNotePlacement = function useNotePlacement(
    options: UseNotePlacementOptions,
  ): ReturnType<typeof buildPlacementResult> {
    const position = usePlacementPositionState(options),
      collection = usePlacementCollectionState(options),
      notes = useDestinationNotesState(),
      request = usePlacementRequestState(options),
      state: PlacementState = { collection, notes, position, request },
      actions = createPlacementActions(options, state);
    return buildPlacementResult(options, state, actions);
  };

export default useNotePlacement;
