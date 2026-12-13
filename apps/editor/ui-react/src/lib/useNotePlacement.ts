import { useRef, useState } from "react";
import { getNotes, getTags } from "./api";
import { errorMessage } from "./errors";
import { needsPositionReference } from "./noteForm";
import type { PositionMode } from "./noteForm";
import type { Collection, Note } from "../types/domain";

interface UseNotePlacementOptions {
  collections: Collection[];
  initialPositionMode: PositionMode;
  initialPositionReferenceId: number | null;
  isCreateMode: boolean;
  noteId: number | string | null;
  selectedCollectionId: number | null;
  setError: (message: string) => void;
  setSuggestions: (tags: string[]) => void;
}

export function useNotePlacement({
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
    noteId ? "keep" : initialPositionMode,
  );
  const [positionReferenceId, setPositionReferenceId] = useState<number | null>(
    noteId ? null : initialPositionReferenceId,
  );
  const [destinationCollectionId, setDestinationCollectionId] = useState<
    number | null
  >(selectedCollectionId);
  const [showCollectionAfterSave, setShowCollectionAfterSave] = useState(true);
  const [allNotes, setAllNotes] = useState<Note[]>([]);
  const [destinationNotesOverride, setDestinationNotesOverride] = useState<
    Note[] | null
  >(null);
  const [destinationNotesLoading, setDestinationNotesLoading] = useState(false);
  const [destinationNotesError, setDestinationNotesError] = useState("");
  const destinationRequestRef = useRef(0);
  const sourceCollectionSelected = Number.isInteger(selectedCollectionId);

  const positionNeedsReference = needsPositionReference(positionMode);
  const positionInvalid =
    positionNeedsReference && positionReferenceId === null;
  const movingToDifferentCollection =
    !isCreateMode && destinationCollectionId !== selectedCollectionId;
  const targetCollectionId = destinationCollectionId ?? selectedCollectionId;
  const hasTargetCollection = Number.isInteger(targetCollectionId);
  const targetCollection =
    collections.find(
      (collection) => collection.id === targetCollectionId,
    ) ?? null;
  // The caption names the note's Collection. In edit mode that stays the one
  // the note was loaded from until a save actually moves it; a new note has no
  // home yet, so its chosen destination is the honest caption.
  const captionCollection = isCreateMode
    ? targetCollection
    : (collections.find(
        (collection) => collection.id === selectedCollectionId,
      ) ?? null);
  // While moving to a different collection, the position picker reflects that
  // collection's notes instead of the ones the form originally loaded.
  const positionSourceNotes = destinationNotesOverride ?? allNotes;
  // Notes other than the one being edited — used for both the visibility guard
  // and the picker list.
  const otherNotes = positionSourceNotes.filter(
    (note) => note.id !== Number(noteId),
  );
  const destinationDiffers = targetCollectionId !== selectedCollectionId;

  function handleDestinationCollectionChange(
    rawCollectionId: string | number,
  ): void {
    const nextCollectionId = Number(rawCollectionId);
    const requestId = ++destinationRequestRef.current;
    const isCurrentRequest = () => destinationRequestRef.current === requestId;

    setDestinationCollectionId(nextCollectionId);
    setPositionReferenceId(null);
    setPositionMode("end");

    if (nextCollectionId === selectedCollectionId) {
      setDestinationNotesOverride(null);
      setDestinationNotesLoading(false);
      setDestinationNotesError("");
      setPositionMode(isCreateMode ? initialPositionMode : "keep");
      return;
    }

    // The picker must not fall back to the notes the form started with while
    // the destination's own list loads: those belong to another collection.
    setDestinationNotesOverride([]);
    setDestinationNotesLoading(true);
    setDestinationNotesError("");

    getNotes(nextCollectionId)
      .then((payload) => {
        if (!isCurrentRequest()) return;
        setDestinationNotesOverride(payload.notes ?? []);
      })
      .catch((fetchError: unknown) => {
        if (!isCurrentRequest()) return;
        setDestinationNotesError("Could not load this collection’s notes.");
        setError(errorMessage(fetchError));
      })
      .finally(() => {
        if (!isCurrentRequest()) return;
        setDestinationNotesLoading(false);
      });

    // Only the collection-less create form steers tag suggestions: its first
    // collection is chosen here. Moving an existing Note keeps the suggestions
    // it loaded with its own collection.
    if (!sourceCollectionSelected) {
      getTags(nextCollectionId)
        .then((payload) => {
          if (!isCurrentRequest()) return;
          setSuggestions((payload.tags ?? []).map((tag) => tag.name));
        })
        .catch(() => {
          // A missing suggestion list never blocks the save.
        });
    }
  }

  function handlePositionModeChange(mode: PositionMode): void {
    setPositionMode(mode);
    setPositionReferenceId(null);
  }

  function reset(): void {
    setPositionMode(noteId ? "keep" : initialPositionMode);
    setPositionReferenceId(noteId ? null : initialPositionReferenceId);
    setDestinationCollectionId(selectedCollectionId);
    setDestinationNotesOverride(null);
    setDestinationNotesLoading(false);
    setDestinationNotesError("");
    destinationRequestRef.current += 1;
    setShowCollectionAfterSave(true);
  }

  function cancelPendingDestination(): void {
    destinationRequestRef.current += 1;
  }

  return {
    allNotes,
    captionCollection,
    destinationCollectionId,
    destinationDiffers,
    destinationNotesError,
    destinationNotesLoading,
    destinationNotesOverride,
    handleDestinationCollectionChange,
    handlePositionModeChange,
    hasTargetCollection,
    movingToDifferentCollection,
    otherNotes,
    positionInvalid,
    positionMode,
    positionReferenceId,
    positionSourceNotes,
    reset,
    cancelPendingDestination,
    setAllNotes,
    setDestinationNotesError,
    setPositionReferenceId,
    setShowCollectionAfterSave,
    showCollectionAfterSave,
    targetCollection,
    targetCollectionId,
  };
}

export type NotePlacementController = ReturnType<typeof useNotePlacement>;
