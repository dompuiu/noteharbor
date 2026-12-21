import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import connectionModule from "./connection";
import errorsModule from "./errors";

interface UseTableNotesOptions {
  collectionId: number | undefined;
  collections: DomainTypes.Collection[];
  loadingCollections: boolean;
  onNoteCountChange?: (collectionId: number, count: number) => void;
}

interface UseNotesStateOptions {
  collectionId: number | undefined;
  loadingCollections: boolean;
}

interface UsePreparedNotesLoadOptions {
  collectionId: number | undefined;
  loadAttempt: number;
  loadingCollections: boolean;
  setLoadError: Dispatch<SetStateAction<string>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setNotes: Dispatch<SetStateAction<DomainTypes.Note[]>>;
}

interface UseNotesCountEffectOptions {
  collectionId: number | undefined;
  notes: DomainTypes.Note[];
  notesCollectionIdRef: RefObject<number | undefined>;
  onNoteCountChange?: (collectionId: number, count: number) => void;
}

const { errorMessage } = errorsModule,
  { getNotes } = apiModule,
  { reportConnectionFailure } = connectionModule,
  useNotesState = function useNotesState({
    collectionId,
    loadingCollections,
  }: UseNotesStateOptions) {
    const [notes, setNotes] = useState<DomainTypes.Note[]>([]),
      // Synchronous mirror of the painted list for a key repeat that lands before
      // The state update has committed.
      notesRef: RefObject<DomainTypes.Note[]> = useRef(notes),
      // The collection the `notes` state belongs to. A route change renders once
      // With the new id and the previous collection's rows still in state, so the
      // Hand-off reveal waits for this to name the destination before it looks
      // For the moved notes.
      notesCollectionIdRef = useRef<number | undefined>(undefined),
      [loading, setLoading] = useState(true),
      [loadError, setLoadError] = useState(""),
      // Bumped by the load-error panel's Try again. It is the effect's only
      // Manual trigger: collection switches and the first mount change the other
      // Dependencies.
      [loadAttempt, setLoadAttempt] = useState(0),
      // The one place notes state is committed, so the "which collection do these
      // Rows belong to" marker can never drift from the rows themselves.
      showNotes = function showNotes(
        nextNotes: DomainTypes.Note[],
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
      };

    useEffect(() => {
      notesRef.current = notes;
    }, [notes]);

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
          const error = fetchError as ApiTypes.ApiError;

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

    return {
      loadAttempt,
      loadError,
      loadNotes,
      loading,
      notes,
      notesCollectionIdRef,
      notesRef,
      retryNotesLoad,
      setLoadError,
      setLoading,
      setNotes,
      showNotes,
    };
  },
  usePreparedNotesLoad = function usePreparedNotesLoad({
    collectionId,
    loadAttempt,
    loadingCollections,
    setLoadError,
    setLoading,
    setNotes,
  }: UsePreparedNotesLoadOptions) {
    const loadKey = `${collectionId}:${loadingCollections}:${loadAttempt}`,
      [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>(
        undefined,
      );

    if (preparedLoadKey === loadKey) {
      return;
    }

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
  },
  useNotesCountEffect = function useNotesCountEffect({
    collectionId,
    notes,
    notesCollectionIdRef,
    onNoteCountChange,
  }: UseNotesCountEffectOptions) {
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
    }, [collectionId, notes, notesCollectionIdRef, onNoteCountChange]);
  },
  // The Table screen's rows: the fetch, its retry, the owner marker that says
  // Which collection the list belongs to, and the count the rail's badge reads.
  useTableNotes = function useTableNotes({
    collectionId,
    collections,
    loadingCollections,
    onNoteCountChange,
  }: UseTableNotesOptions) {
    const state = useNotesState({ collectionId, loadingCollections }),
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

    usePreparedNotesLoad({
      collectionId,
      loadAttempt: state.loadAttempt,
      loadingCollections,
      setLoadError: state.setLoadError,
      setLoading: state.setLoading,
      setNotes: state.setNotes,
    });
    useNotesCountEffect({
      collectionId,
      notes: state.notes,
      notesCollectionIdRef: state.notesCollectionIdRef,
      onNoteCountChange,
    });

    return {
      bumpCollectionNoteCount,
      loadError: state.loadError,
      loadNotes: state.loadNotes,
      loading: state.loading,
      notes: state.notes,
      notesCollectionIdRef: state.notesCollectionIdRef,
      notesRef: state.notesRef,
      retryNotesLoad: state.retryNotesLoad,
      setNotes: state.setNotes,
    };
  };

export default useTableNotes;
