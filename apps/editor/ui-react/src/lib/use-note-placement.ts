import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import noteFormModule, { type PositionMode } from "./note-form";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import chooseLazy from "./choose-lazy";
import errorsModule from "./errors";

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

const { getNotes, getTags } = apiModule,
  { isCollectionId, needsPositionReference } = noteFormModule,
  { errorMessage } = errorsModule,
  hasPlacementNoteId = function hasPlacementNoteId(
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
      const loadDestinationCollection =
          async function loadDestinationCollection(options: {
            readonly destinationRequestRef: { readonly current: number };
            readonly nextCollectionId: number;
            readonly requestId: number;
            readonly setDestinationNotesError: (message: string) => void;
            readonly setDestinationNotesLoading: (isLoading: boolean) => void;
            readonly setDestinationNotesOverride: (
              notes: readonly DomainTypes.Note[] | undefined,
            ) => void;
            readonly setError: (message: string) => void;
            readonly setSuggestions: (tags: readonly string[]) => void;
            readonly sourceCollectionSelected: boolean;
          }): Promise<void> {
            const {
                destinationRequestRef,
                nextCollectionId,
                requestId,
                setDestinationNotesError,
                setDestinationNotesLoading,
                setDestinationNotesOverride,
                setError,
                setSuggestions,
                sourceCollectionSelected,
              } = options,
              isCurrentRequest = (): boolean =>
                destinationRequestRef.current === requestId,
              applyNotes = function applyNotes(
                notes: readonly DomainTypes.Note[],
              ): void {
                if (isCurrentRequest()) {
                  setDestinationNotesOverride(notes);
                }
              },
              applyTags = function applyTags(tags: readonly string[]): void {
                if (isCurrentRequest()) {
                  setSuggestions(tags);
                }
              };

            {
              setDestinationNotesOverride([]);
              setDestinationNotesLoading(true);
              setDestinationNotesError("");

              const loadNotes = async function loadNotes(): Promise<void> {
                  try {
                    const payload = await getNotes(nextCollectionId);
                    applyNotes(payload.notes);
                  } catch (fetchError: unknown) {
                    if (isCurrentRequest()) {
                      setDestinationNotesError(
                        "Could not load this collection’s notes.",
                      );
                      setError(errorMessage(fetchError));
                    }
                  } finally {
                    if (isCurrentRequest()) {
                      setDestinationNotesLoading(false);
                    }
                  }
                },
                loadTags = async function loadTags(): Promise<void> {
                  if (sourceCollectionSelected) {
                    return;
                  }

                  try {
                    const payload = await getTags(nextCollectionId);
                    applyTags(payload.tags.map((tag) => tag.name));
                  } catch {
                    // A missing suggestion list never blocks the save.
                  }
                };

              await Promise.all([loadNotes(), loadTags()]);
            }
          },
        positionNeedsReference = needsPositionReference(positionMode),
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
