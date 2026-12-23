import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import connectionModule from "./connection";
import errorsModule from "./errors";

interface UseNotesStateOptions {
  readonly collectionId: number | undefined;
  readonly loadingCollections: boolean;
}

const { errorMessage } = errorsModule,
  { getNotes } = apiModule,
  { reportConnectionFailure } = connectionModule,
  readErrorReason = function readErrorReason(error: unknown): unknown {
    if (Error.isError(error) && "reason" in error) {
      return error.reason;
    }
    return undefined;
  },
  handleNotesLoadFailure = function handleNotesLoadFailure({
    fetchError,
    isActive,
    setLoadError,
  }: {
    readonly fetchError: unknown;
    readonly isActive: boolean;
    readonly setLoadError: Dispatch<SetStateAction<string>>;
  }): void {
    // An unreachable server or database is the shell's card, not this
    // Table's: hand it up and paint no second "Couldn't load" panel, which
    // Would hide the one recovery that also reconnects every other screen.
    if (!isActive || reportConnectionFailure(readErrorReason(fetchError))) {
      return;
    }

    setLoadError(errorMessage(fetchError));
  },
  useNotesState = function useNotesState({
    collectionId,
    loadingCollections,
  }: UseNotesStateOptions): {
    loadAttempt: number;
    loadError: string;
    loadNotes: () => Promise<readonly DomainTypes.Note[]>;
    loading: boolean;
    notes: readonly DomainTypes.Note[];
    notesCollectionIdRef: RefObject<number | undefined>;
    notesRef: RefObject<readonly DomainTypes.Note[]>;
    retryNotesLoad: () => void;
    setLoadError: Dispatch<SetStateAction<string>>;
    setLoading: Dispatch<SetStateAction<boolean>>;
    setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
    showNotes: (
      nextNotes: readonly DomainTypes.Note[],
      ownerCollectionId?: number,
    ) => void;
  } {
    const [notes, setNotes] = useState<readonly DomainTypes.Note[]>([]),
      // Synchronous mirror of the painted list for a key repeat that lands before
      // The state update has committed.
      notesReference: RefObject<readonly DomainTypes.Note[]> = useRef(notes),
      // The collection the `notes` state belongs to. A route change renders once
      // With the new id and the previous collection's rows still in state, so the
      // Hand-off reveal waits for this to name the destination before it looks
      // For the moved notes.
      notesCollectionIdReference = useRef<number | undefined>(undefined),
      [loading, setLoading] = useState(true),
      [loadError, setLoadError] = useState(""),
      // Bumped by the load-error panel's Try again. It is the effect's only
      // Manual trigger: collection switches and the first mount change the other
      // Dependencies.
      [loadAttempt, setLoadAttempt] = useState(0),
      // The one place notes state is committed, so the "which collection do these
      // Rows belong to" marker can never drift from the rows themselves.
      showNotes = function showNotes(
        nextNotes: readonly DomainTypes.Note[],
        ownerCollectionId?: number,
      ): void {
        notesCollectionIdReference.current = ownerCollectionId;
        setNotes(nextNotes);
      },
      loadNotes = async function loadNotes(): Promise<
        readonly DomainTypes.Note[]
      > {
        if (!Number.isInteger(collectionId)) {
          showNotes([]);
          return [];
        }

        const payload = await getNotes(collectionId);
        showNotes(payload.notes, collectionId);
        return payload.notes;
      },
      retryNotesLoad = function retryNotesLoad(): void {
        setLoadAttempt((attempt) => attempt + 1);
      };

    useEffect(() => {
      notesReference.current = notes;
    }, [notes]);

    useEffect((): (() => void) | undefined => {
      if (loadingCollections) {
        return undefined;
      }

      if (!Number.isInteger(collectionId)) {
        notesCollectionIdReference.current = undefined;
        return undefined;
      }

      let isActive = true;
      // The new collection's list has not landed yet. A route change renders
      // Once with the new id and the previous collection's notes, and a reveal
      // Must not read that stale list as the destination's.
      notesCollectionIdReference.current = undefined;

      const applyNotes = function applyNotes(
          notes: readonly DomainTypes.Note[],
        ): void {
          if (isActive) {
            showNotes(notes, collectionId);
          }
        },
        loadCollectionNotes =
          async function loadCollectionNotes(): Promise<void> {
            try {
              const notesPayload = await getNotes(collectionId);
              applyNotes(notesPayload.notes);
            } catch (fetchError) {
              handleNotesLoadFailure({ fetchError, isActive, setLoadError });
            } finally {
              if (isActive) {
                setLoading(false);
              }
            }
          };

      void loadCollectionNotes();

      return (): void => {
        isActive = false;
      };
    }, [collectionId, loadingCollections, loadAttempt]);

    return {
      loadAttempt,
      loadError,
      loadNotes,
      loading,
      notes,
      notesCollectionIdRef: notesCollectionIdReference,
      notesRef: notesReference,
      retryNotesLoad,
      setLoadError,
      setLoading,
      setNotes,
      showNotes,
    };
  },
  notesStateModule = {
    useNotesState,
  };

export default notesStateModule;
