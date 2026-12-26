"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type { PositionMode } from "./note-form";
import chooseLazy from "./choose-lazy";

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

interface PlacementPositionState {
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly setPositionMode: Dispatch<SetStateAction<PositionMode>>;
  readonly setPositionReferenceId: Dispatch<SetStateAction<number | undefined>>;
}

interface PlacementCollectionState {
  readonly allNotes: readonly DomainTypes.Note[];
  readonly destinationCollectionId: number | undefined;
  readonly setAllNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly setDestinationCollectionId: Dispatch<
    SetStateAction<number | undefined>
  >;
  readonly setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
  readonly showCollectionAfterSave: boolean;
}

interface PlacementNotesState {
  readonly destinationNotesError: string;
  readonly destinationNotesLoading: boolean;
  readonly destinationNotesOverride: readonly DomainTypes.Note[] | undefined;
  readonly setDestinationNotesError: Dispatch<SetStateAction<string>>;
  readonly setDestinationNotesLoading: Dispatch<SetStateAction<boolean>>;
  readonly setDestinationNotesOverride: Dispatch<
    SetStateAction<readonly DomainTypes.Note[] | undefined>
  >;
}

interface PlacementRequestState {
  readonly destinationRequestReference: LockedReferenceObject<number>;
  readonly sourceCollectionSelected: boolean;
}

const initialPositionModeFor = function initialPositionModeFor(
    options: UseNotePlacementOptions,
  ): PositionMode {
    return chooseLazy(
      options.noteId,
      (): PositionMode => "keep",
      (): PositionMode => options.initialPositionMode,
    );
  },
  initialPositionReferenceIdFor = function initialPositionReferenceIdFor(
    options: UseNotePlacementOptions,
  ): number | undefined {
    return chooseLazy(
      options.noteId,
      (): undefined => undefined,
      () => options.initialPositionReferenceId,
    );
  },
  usePlacementPositionState = function usePlacementPositionState(
    options: UseNotePlacementOptions,
  ): PlacementPositionState {
    const [positionMode, setPositionMode] = useState<PositionMode>(
        initialPositionModeFor(options),
      ),
      [positionReferenceId, setPositionReferenceId] = useState<
        number | undefined
      >(initialPositionReferenceIdFor(options));

    return {
      positionMode,
      positionReferenceId,
      setPositionMode,
      setPositionReferenceId,
    };
  },
  usePlacementCollectionState = function usePlacementCollectionState(
    options: UseNotePlacementOptions,
  ): PlacementCollectionState {
    const [destinationCollectionId, setDestinationCollectionId] = useState<
        number | undefined
      >(options.selectedCollectionId),
      [showCollectionAfterSave, setShowCollectionAfterSave] = useState(true),
      [allNotes, setAllNotes] = useState<readonly DomainTypes.Note[]>([]);

    return {
      allNotes,
      destinationCollectionId,
      setAllNotes,
      setDestinationCollectionId,
      setShowCollectionAfterSave,
      showCollectionAfterSave,
    };
  },
  useDestinationNotesState =
    function useDestinationNotesState(): PlacementNotesState {
      const [destinationNotesOverride, setDestinationNotesOverride] = useState<
          readonly DomainTypes.Note[] | undefined
        >(),
        [destinationNotesLoading, setDestinationNotesLoading] = useState(false),
        [destinationNotesError, setDestinationNotesError] = useState("");

      return {
        destinationNotesError,
        destinationNotesLoading,
        destinationNotesOverride,
        setDestinationNotesError,
        setDestinationNotesLoading,
        setDestinationNotesOverride,
      };
    },
  usePlacementRequestState = function usePlacementRequestState(
    options: UseNotePlacementOptions,
  ): PlacementRequestState {
    const destinationRequestReference = useRef(0);

    useEffect(() => {
      destinationRequestReference.current += 1;
    }, [
      options.initialPositionMode,
      options.initialPositionReferenceId,
      options.noteId,
      options.selectedCollectionId,
    ]);

    return {
      destinationRequestReference,
      sourceCollectionSelected: Number.isInteger(options.selectedCollectionId),
    };
  },
  useNotePlacementStateModule = {
    useDestinationNotesState,
    usePlacementCollectionState,
    usePlacementPositionState,
    usePlacementRequestState,
  };

export default useNotePlacementStateModule;
