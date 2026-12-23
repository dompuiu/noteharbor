import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import noteFormModule, { type PositionMode } from "./note-form";
import type DomainTypes from "../types/domain";
import chooseLazy from "./choose-lazy";
import useNotePlacementHelpersModule from "./use-note-placement-helpers";
import useNotePlacementLoadModule from "./use-note-placement-load";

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

const { isCollectionId, needsPositionReference } = noteFormModule,
  {
    captionCollectionFor,
    initialPlacementState,
    restoreSameCollectionPlacement,
  } = useNotePlacementHelpersModule,
  { loadDestinationCollection } = useNotePlacementLoadModule,
  useNotePlacement = function useNotePlacement({
    collections,
    initialPositionMode,
    initialPositionReferenceId,
    isCreateMode,
    noteId,
    selectedCollectionId,
    setError,
    setSuggestions,
  }: UseNotePlacementOptions): {
    captionCollection: DomainTypes.Collection | undefined;
    destinationCollectionId: number | undefined;
    destinationDiffers: boolean;
    destinationNotesError: string;
    destinationNotesLoading: boolean;
    handleDestinationCollectionChange: (
      rawCollectionId: string | number,
    ) => void;
    handlePositionModeChange: (mode: PositionMode) => void;
    hasTargetCollection: boolean;
    movingToDifferentCollection: boolean;
    otherNotes: DomainTypes.Note[];
    positionInvalid: boolean;
    positionMode: PositionMode;
    positionReferenceId: number | undefined;
    reset: () => void;
    setAllNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
    setPositionReferenceId: Dispatch<SetStateAction<number | undefined>>;
    setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
    showCollectionAfterSave: boolean;
    targetCollection: DomainTypes.Collection | undefined;
    targetCollectionId: number | undefined;
  } {
    const [positionMode, setPositionMode] = useState<PositionMode>(
        chooseLazy(
          noteId,
          () => "keep",
          () => initialPositionMode,
        ),
      ),
      [positionReferenceId, setPositionReferenceId] = useState<
        number | undefined
      >(
        chooseLazy(
          noteId,
          (): undefined => {},
          () => initialPositionReferenceId,
        ),
      ),
      [destinationCollectionId, setDestinationCollectionId] = useState<
        number | undefined
      >(selectedCollectionId),
      [showCollectionAfterSave, setShowCollectionAfterSave] = useState(true),
      [allNotes, setAllNotes] = useState<readonly DomainTypes.Note[]>([]),
      [destinationNotesOverride, setDestinationNotesOverride] = useState<
        readonly DomainTypes.Note[] | undefined
      >(),
      [destinationNotesLoading, setDestinationNotesLoading] = useState(false),
      [destinationNotesError, setDestinationNotesError] = useState(""),
      destinationRequestReference = useRef(0),
      sourceCollectionSelected = Number.isInteger(selectedCollectionId);

    useEffect(() => {
      destinationRequestReference.current += 1;
    }, [
      initialPositionMode,
      initialPositionReferenceId,
      noteId,
      selectedCollectionId,
    ]);

    {
      const positionNeedsReference = needsPositionReference(positionMode),
        positionInvalid =
          positionNeedsReference && positionReferenceId === undefined,
        isMovingToDifferentCollection =
          !isCreateMode && destinationCollectionId !== selectedCollectionId,
        targetCollectionId = destinationCollectionId ?? selectedCollectionId,
        hasTargetCollection = isCollectionId(targetCollectionId),
        targetCollection =
          collections.find(
            (collection) => collection.id === targetCollectionId,
          ) ?? undefined,
        captionCollection = captionCollectionFor({
          collections,
          isCreateMode,
          selectedCollectionId,
          targetCollection,
        }),
        // While moving to a different collection, the position picker reflects that
        // Collection's notes instead of the ones the form originally loaded.
        positionSourceNotes = destinationNotesOverride ?? allNotes,
        // Notes other than the one being edited — used for both the visibility guard
        // And the picker list.
        otherNotes = positionSourceNotes.filter(
          (note) => note.id !== Number(noteId),
        ),
        isDestinationDiffers = targetCollectionId !== selectedCollectionId,
        handleDestinationCollectionChange =
          function handleDestinationCollectionChange(
            rawCollectionId: string | number,
          ): void {
            const nextCollectionId = Number(rawCollectionId),
              requestId = ++destinationRequestReference.current;

            setDestinationCollectionId(nextCollectionId);
            setPositionReferenceId(undefined);
            setPositionMode("end");

            if (nextCollectionId === selectedCollectionId) {
              setPositionMode(
                restoreSameCollectionPlacement({
                  initialPositionMode,
                  isCreateMode,
                  setDestinationNotesError,
                  setDestinationNotesLoading,
                  setDestinationNotesOverride,
                }),
              );
              return;
            }

            // The picker must not fall back to the notes the form started with while
            // The destination's own list loads: those belong to another collection.
            void loadDestinationCollection({
              destinationRequestRef: destinationRequestReference,
              nextCollectionId,
              requestId,
              setDestinationNotesError,
              setDestinationNotesLoading,
              setDestinationNotesOverride,
              setError,
              setSuggestions,
              sourceCollectionSelected,
            });
          },
        handlePositionModeChange = function handlePositionModeChange(
          mode: PositionMode,
        ): void {
          setPositionMode(mode);
          setPositionReferenceId(undefined);
        },
        reset = function reset(): void {
          const {
            positionMode: resetPositionMode,
            positionReferenceId: resetPositionReferenceId,
          } = initialPlacementState(
            noteId,
            initialPositionMode,
            initialPositionReferenceId,
          );
          setPositionMode(resetPositionMode);
          setPositionReferenceId(resetPositionReferenceId);
          setDestinationCollectionId(selectedCollectionId);
          setDestinationNotesOverride(undefined);
          setDestinationNotesLoading(false);
          setDestinationNotesError("");
          setShowCollectionAfterSave(true);
        };

      return {
        captionCollection,
        destinationCollectionId,
        destinationDiffers: isDestinationDiffers,
        destinationNotesError,
        destinationNotesLoading,
        handleDestinationCollectionChange,
        handlePositionModeChange,
        hasTargetCollection,
        movingToDifferentCollection: isMovingToDifferentCollection,
        otherNotes,
        positionInvalid,
        positionMode,
        positionReferenceId,
        reset,
        setAllNotes,
        setPositionReferenceId,
        setShowCollectionAfterSave,
        showCollectionAfterSave,
        targetCollection,
        targetCollectionId,
      };
    }
  };

export default useNotePlacement;
