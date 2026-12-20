import { useEffect, useRef, useState } from "react";
import { getNotes, getTags } from "./api";
import { errorMessage } from "./errors";
import { isCollectionId, needsPositionReference } from "./noteForm";
import type { PositionMode } from "./noteForm";
import type { Collection, Note } from "../types/domain";
import { chooseLazy } from "./chooseLazy";

interface UseNotePlacementOptions {
  collections: Collection[];
  initialPositionMode: PositionMode;
  initialPositionReferenceId: number | undefined;
  isCreateMode: boolean;
  noteId: number | string | undefined;
  selectedCollectionId: number | undefined;
  setError: (message: string) => void;
  setSuggestions: (tags: string[]) => void;
}

export const useNotePlacement = function useNotePlacement({
  collections,
  initialPositionMode,
  initialPositionReferenceId,
  isCreateMode,
  noteId,
  selectedCollectionId,
  setError,
  setSuggestions,
}: UseNotePlacementOptions) {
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
        () => undefined,
        () => initialPositionReferenceId,
      ),
    ),
    [destinationCollectionId, setDestinationCollectionId] = useState<
      number | undefined
    >(selectedCollectionId),
    [showCollectionAfterSave, setShowCollectionAfterSave] = useState(true),
    [allNotes, setAllNotes] = useState<Note[]>([]),
    [destinationNotesOverride, setDestinationNotesOverride] = useState<
      Note[] | undefined
    >(undefined),
    [destinationNotesLoading, setDestinationNotesLoading] = useState(false),
    [destinationNotesError, setDestinationNotesError] = useState(""),
    destinationRequestRef = useRef(0),
    sourceCollectionSelected = Number.isInteger(selectedCollectionId);

  useEffect(() => {
    destinationRequestRef.current += 1;
  }, [
    initialPositionMode,
    initialPositionReferenceId,
    noteId,
    selectedCollectionId,
  ]);

  {
    const positionNeedsReference = needsPositionReference(positionMode),
      positionInvalid =
        positionNeedsReference && positionReferenceId == undefined,
      movingToDifferentCollection =
        !isCreateMode && destinationCollectionId !== selectedCollectionId,
      targetCollectionId = destinationCollectionId ?? selectedCollectionId,
      hasTargetCollection = isCollectionId(targetCollectionId),
      targetCollection =
        collections.find(
          (collection) => collection.id === targetCollectionId,
        ) ?? undefined;
    // The caption names the note's Collection. In edit mode that stays the one
    // The note was loaded from until a save actually moves it; a new note has no
    // Home yet, so its chosen destination is the honest caption.
    let captionCollection,
      positionSourceNotes,
      otherNotes,
      destinationDiffers,
      handleDestinationCollectionChange,
      handlePositionModeChange,
      reset;
    if (isCreateMode) {
      captionCollection = targetCollection;
    } else {
      captionCollection =
        collections.find(
          (collection) => collection.id === selectedCollectionId,
        ) ?? undefined;
    }

    // While moving to a different collection, the position picker reflects that
    // Collection's notes instead of the ones the form originally loaded.
    positionSourceNotes = destinationNotesOverride ?? allNotes;
    // Notes other than the one being edited — used for both the visibility guard
    // And the picker list.
    otherNotes = positionSourceNotes.filter(
      (note) => note.id !== Number(noteId),
    );
    destinationDiffers = targetCollectionId !== selectedCollectionId;

    handleDestinationCollectionChange =
      function handleDestinationCollectionChange(
        rawCollectionId: string | number,
      ): void {
        const nextCollectionId = Number(rawCollectionId),
          requestId = ++destinationRequestRef.current,
          isCurrentRequest = () => destinationRequestRef.current === requestId;

        setDestinationCollectionId(nextCollectionId);
        setPositionReferenceId(undefined);
        setPositionMode("end");

        if (nextCollectionId === selectedCollectionId) {
          setDestinationNotesOverride(undefined);
          setDestinationNotesLoading(false);
          setDestinationNotesError("");
          let value: PositionMode;
          if (isCreateMode) {
            value = initialPositionMode;
          } else {
            value = "keep";
          }
          setPositionMode(value);
          return;
        }

        // The picker must not fall back to the notes the form started with while
        // The destination's own list loads: those belong to another collection.
        setDestinationNotesOverride([]);
        setDestinationNotesLoading(true);
        setDestinationNotesError("");

        getNotes(nextCollectionId)
          .then((payload) => {
            if (!isCurrentRequest()) {
              return;
            }
            setDestinationNotesOverride(payload.notes);
          })
          .catch((fetchError: unknown) => {
            if (!isCurrentRequest()) {
              return;
            }
            setDestinationNotesError("Could not load this collection’s notes.");
            setError(errorMessage(fetchError));
          })
          .finally(() => {
            if (!isCurrentRequest()) {
              return;
            }
            setDestinationNotesLoading(false);
          });

        // Only the collection-less create form steers tag suggestions: its first
        // Collection is chosen here. Moving an existing Note keeps the suggestions
        // It loaded with its own collection.
        if (!sourceCollectionSelected) {
          getTags(nextCollectionId)
            .then((payload) => {
              if (!isCurrentRequest()) {
                return;
              }
              setSuggestions(payload.tags.map((tag) => tag.name));
            })
            .catch(() => {
              // A missing suggestion list never blocks the save.
            });
        }
      };
    handlePositionModeChange = function handlePositionModeChange(
      mode: PositionMode,
    ): void {
      setPositionMode(mode);
      setPositionReferenceId(undefined);
    };
    reset = function reset(): void {
      let value: PositionMode, value2;
      if (noteId) {
        value = "keep";
      } else {
        value = initialPositionMode;
      }
      setPositionMode(value);

      if (noteId) {
        value2 = undefined;
      } else {
        value2 = initialPositionReferenceId;
      }
      setPositionReferenceId(value2);
      setDestinationCollectionId(selectedCollectionId);
      setDestinationNotesOverride(undefined);
      setDestinationNotesLoading(false);
      setDestinationNotesError("");
      setShowCollectionAfterSave(true);
    };

    return {
      captionCollection,
      destinationCollectionId,
      destinationDiffers,
      destinationNotesError,
      destinationNotesLoading,
      handleDestinationCollectionChange,
      handlePositionModeChange,
      hasTargetCollection,
      movingToDifferentCollection,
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
