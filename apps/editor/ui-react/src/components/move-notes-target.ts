import { useEffect, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import apiModule from "../lib/api";

interface UseMoveNotesTargetOptions {
  readonly destinationCollectionId: number | undefined;
  readonly noteIds: readonly number[];
  readonly requestKey: string;
  readonly sameCollection: boolean;
  readonly setError: (message: string) => void;
  readonly setPositionReferenceId: (id: number | undefined) => void;
}

const { getNotes } = apiModule,
  errorMessage = function errorMessage(error: unknown): string {
    if (Error.isError(error)) {
      return error.message;
    }
    return String(error);
  },
  // The Table screen's one way of moving notes to another collection: the bulk
  // Bar and a row's actions menu both open it. It always calls the scoped bulk
  // Endpoint (one note travels as a list of one), so the row menu and the bulk
  // Bar move notes through the same all-or-nothing path.
  firstOtherCollection = function firstOtherCollection(
    collections: readonly DomainTypes.Collection[],
    currentCollectionId: number,
  ): DomainTypes.Collection | undefined {
    return (
      collections.find((collection) => collection.id !== currentCollectionId) ??
      collections.at(0)
    );
  },
  resolveEmptyPositionMessage = function resolveEmptyPositionMessage(
    noteCount: number,
  ): string {
    if (noteCount === 1) {
      return "This note will be the only one in the destination collection.";
    }
    return "These notes will be the only ones in the destination collection.";
  },
  resolveMovedMessage = function resolveMovedMessage(
    noteCount: number,
    collectionName: string,
  ): string {
    if (noteCount === 1) {
      return `Moved to ${collectionName}.`;
    }
    return `Moved ${noteCount} notes to ${collectionName}.`;
  },
  useMoveNotesTarget = function useMoveNotesTarget({
    destinationCollectionId,
    noteIds,
    requestKey,
    sameCollection,
    setError,
    setPositionReferenceId,
  }: UseMoveNotesTargetOptions): { targetNotes: readonly DomainTypes.Note[] } {
    const targetRequestReference = useRef(0),
      [targetNotes, setTargetNotes] = useState<readonly DomainTypes.Note[]>([]),
      [preparedRequestKey, setPreparedRequestKey] = useState<
        string | undefined
      >();
    if (preparedRequestKey !== requestKey) {
      setPreparedRequestKey(requestKey);
      setPositionReferenceId(undefined);
      setError("");
      if (destinationCollectionId === undefined || sameCollection) {
        setTargetNotes([]);
      }
    }

    useEffect(() => {
      const requestId = ++targetRequestReference.current;

      if (destinationCollectionId === undefined || sameCollection) {
        return (): void => {
          targetRequestReference.current += 1;
        };
      }

      {
        const applyTargetNotes = function applyTargetNotes(
            payload: Awaited<ReturnType<typeof getNotes>>,
          ): void {
            if (requestId !== targetRequestReference.current) {
              return;
            }

            const movingIds = new Set(noteIds);
            setTargetNotes(
              payload.notes.filter((note) => !movingIds.has(note.id)),
            );
          },
          loadTargetNotes = async function loadTargetNotes(): Promise<void> {
            try {
              applyTargetNotes(await getNotes(destinationCollectionId));
            } catch (fetchError: unknown) {
              if (requestId === targetRequestReference.current) {
                setError(errorMessage(fetchError));
              }
            }
          };
        void loadTargetNotes();
      }

      return (): void => {
        targetRequestReference.current += 1;
      };
    }, [destinationCollectionId, noteIds, sameCollection, setError]);

    return { targetNotes };
  },
  moveNotesTargetModule = {
    errorMessage,
    firstOtherCollection,
    resolveEmptyPositionMessage,
    resolveMovedMessage,
    useMoveNotesTarget,
  };

export default moveNotesTargetModule;
