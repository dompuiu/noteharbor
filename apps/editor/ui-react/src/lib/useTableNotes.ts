import type { Collection, Note } from "../types/domain";
import { useEffect, useRef, useState } from "react";
import type { ApiError } from "../types/api";
import type { RefObject } from "react";
import { errorMessage } from "./errors";
import { getNotes } from "./api";
import { reportConnectionFailure } from "./connection";

interface UseTableNotesOptions {
  collectionId: number | undefined;
  collections: Collection[];
  loadingCollections: boolean;
  onNoteCountChange?: (collectionId: number, count: number) => void;
}

// The Table screen's rows: the fetch, its retry, the owner marker that says
// Which collection the list belongs to, and the count the rail's badge reads.
export const useTableNotes = function useTableNotes({
  collectionId,
  collections,
  loadingCollections,
  onNoteCountChange,
}: UseTableNotesOptions) {
  const [notes, setNotes] = useState<Note[]>([]),
    // Synchronous mirror of the painted list for a key repeat that lands before
    // The state update has committed.
    notesRef: RefObject<Note[]> = useRef(notes);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);
  // The collection the `notes` state belongs to. A route change renders once
  // With the new id and the previous collection's rows still in state, so the
  // Hand-off reveal waits for this to name the destination before it looks
  // For the moved notes.
  {
    const notesCollectionIdRef = useRef<number | undefined>(undefined),
      [loading, setLoading] = useState(true),
      [loadError, setLoadError] = useState(""),
      // Bumped by the load-error panel's Try again. It is the effect's only
      // Manual trigger: collection switches and the first mount change the other
      // Dependencies.
      [loadAttempt, setLoadAttempt] = useState(0);

    // The one place notes state is committed, so the "which collection do these
    // Rows belong to" marker can never drift from the rows themselves.
    let showNotes = function showNotes(
        nextNotes: Note[],
        ownerCollectionId: number | undefined,
      ) {
        notesCollectionIdRef.current = ownerCollectionId;
        setNotes(nextNotes);
      },
      loadNotes = async function loadNotes() {
        if (!Number.isInteger(collectionId)) {
          showNotes([], undefined);
          return [];
        }

        const payload = await getNotes(collectionId);
        showNotes(payload.notes, collectionId);
        return payload.notes;
      },
      retryNotesLoad = function retryNotesLoad() {
        setLoadAttempt((attempt) => attempt + 1);
      },
      // A note that lands in another collection never appears in this table's
      // List, so the destination's badge is raised from the count the rail already
      // Shows. The destination's own table reports the exact number when it loads.
      bumpCollectionNoteCount = function bumpCollectionNoteCount(
        destinationCollectionId: number,
        delta: number,
      ) {
        const destination =
          collections.find((entry) => entry.id === destinationCollectionId) ??
          undefined;

        if (destination) {
          onNoteCountChange?.(
            destinationCollectionId,
            Number(destination.note_count) + delta,
          );
        }
      };

    {
      const loadKey = `${collectionId}:${loadingCollections}:${loadAttempt}`,
        [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>(
          undefined,
        );
      if (preparedLoadKey !== loadKey) {
        setPreparedLoadKey(loadKey);
        if (!loadingCollections) {
          if (!Number.isInteger(collectionId)) {
            setLoading(false);
            setNotes([]);
          } else {
            setLoading(true);
            setLoadError("");
          }
        }
      }
    }

    useEffect(() => {
      if (loadingCollections) {
        return;
      }

      if (!Number.isInteger(collectionId)) {
        notesCollectionIdRef.current = undefined;
        return;
      }

      let active = true;
      // The new collection's list has not landed yet. A route change renders
      // Once with the new id and the previous collection's notes, and a reveal
      // Must not read that stale list as the destination's.
      notesCollectionIdRef.current = undefined;

      getNotes(collectionId)
        .then((notesPayload) => {
          if (active) {
            showNotes(notesPayload.notes, collectionId);
          }
        })
        .catch((fetchError) => {
          if (!active) {
            return;
          }

          // An unreachable server or database is the shell's card, not this
          // Table's: hand it up and paint no second "Couldn't load" panel, which
          // Would hide the one recovery that also reconnects every other screen.
          const error = fetchError as ApiError;

          if (reportConnectionFailure(error.reason)) {
            return;
          }

          setLoadError(errorMessage(error));
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });

      return () => {
        active = false;
      };
    }, [collectionId, loadingCollections, loadAttempt]);

    // The rail's collection badge is painted from the collections list, which is
    // Only read at boot. This table owns the authoritative rows for the open
    // Collection, so each landed list reports its size back: adding, deleting or
    // Moving a note otherwise left the badge on its boot-time count. The owner
    // Marker keeps a list left over from the previous collection from landing on
    // The new one during a switch.
    useEffect(() => {
      if (
        collectionId == undefined ||
        !Number.isInteger(collectionId) ||
        notesCollectionIdRef.current !== collectionId
      ) {
        return;
      }

      onNoteCountChange?.(collectionId, notes.length);
    }, [collectionId, notes, onNoteCountChange]);

    return {
      bumpCollectionNoteCount,
      loadError,
      loadNotes,
      loading,
      notes,
      notesCollectionIdRef,
      notesRef,
      retryNotesLoad,
      setNotes,
    };
  }
};
