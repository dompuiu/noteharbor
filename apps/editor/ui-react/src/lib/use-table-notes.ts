import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import notesStateModule from "./use-table-notes-state";

interface UseTableNotesOptions {
  readonly collectionId: number | undefined;
  readonly collections: readonly DomainTypes.Collection[];
  readonly loadingCollections: boolean;
  readonly onNoteCountChange?: (collectionId: number, count: number) => void;
}

interface UsePreparedNotesLoadOptions {
  readonly collectionId: number | undefined;
  readonly loadAttempt: number;
  readonly loadingCollections: boolean;
  readonly setLoadError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
}

interface UseNotesCountEffectOptions {
  readonly collectionId: number | undefined;
  readonly notes: readonly DomainTypes.Note[];
  readonly notesCollectionIdRef: LockedReferenceObject<number | undefined>;
  readonly onNoteCountChange?: (collectionId: number, count: number) => void;
}

const { useNotesState } = notesStateModule,
  usePreparedNotesLoad = function usePreparedNotesLoad({
    collectionId,
    loadAttempt,
    loadingCollections,
    setLoadError,
    setLoading,
    setNotes,
  }: UsePreparedNotesLoadOptions): void {
    const loadKey = `${collectionId}:${loadingCollections}:${loadAttempt}`,
      [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>();

    if (preparedLoadKey === loadKey) {
      return;
    }

    setPreparedLoadKey(loadKey);
    if (!loadingCollections) {
      if (Number.isInteger(collectionId)) {
        setLoading(true);
        setLoadError("");
      } else {
        setLoading(false);
        setNotes([]);
      }
    }
  },
  useNotesCountEffect = function useNotesCountEffect({
    collectionId,
    notes,
    notesCollectionIdRef,
    onNoteCountChange,
  }: UseNotesCountEffectOptions): void {
    // The rail's collection badge is painted from the collections list, which is
    // Only read at boot. This table owns the authoritative rows for the open
    // Collection, so each landed list reports its size back: adding, deleting or
    // Moving a note otherwise left the badge on its boot-time count. The owner
    // Marker keeps a list left over from the previous collection from landing on
    // The new one during a switch.
    useEffect(() => {
      if (
        collectionId === undefined ||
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
  }: UseTableNotesOptions): {
    bumpCollectionNoteCount: (
      destinationCollectionId: number,
      delta: number,
    ) => void;
    loadError: string;
    loadNotes: () => Promise<readonly DomainTypes.Note[]>;
    loading: boolean;
    notes: readonly DomainTypes.Note[];
    notesCollectionIdRef: RefObject<number | undefined>;
    notesRef: RefObject<readonly DomainTypes.Note[]>;
    retryNotesLoad: () => void;
    setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  } {
    const state = useNotesState({ collectionId, loadingCollections }),
      // A note that lands in another collection never appears in this table's
      // List, so the destination's badge is raised from the count the rail already
      // Shows. The destination's own table reports the exact number when it loads.
      bumpCollectionNoteCount = function bumpCollectionNoteCount(
        destinationCollectionId: number,
        delta: number,
      ): void {
        const destination =
          collections.find((entry) => entry.id === destinationCollectionId) ??
          undefined;

        if (destination) {
          onNoteCountChange?.(
            destinationCollectionId,
            destination.note_count + delta,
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
