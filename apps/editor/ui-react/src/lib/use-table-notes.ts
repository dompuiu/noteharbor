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

interface NotesStateView {
  readonly loadAttempt: number;
  readonly loadError: string;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly loading: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly notesCollectionIdRef: LockedReferenceObject<number | undefined>;
  readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
  readonly retryNotesLoad: () => void;
  readonly setLoadError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
}

interface UseTableNotesResult {
  readonly bumpCollectionNoteCount: (
    destinationCollectionId: number,
    delta: number,
  ) => void;
  readonly loadError: string;
  readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
  readonly loading: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly notesCollectionIdRef: RefObject<number | undefined>;
  readonly notesRef: RefObject<readonly DomainTypes.Note[]>;
  readonly retryNotesLoad: () => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
}

const { useNotesState } = notesStateModule,
  usePreparedNotesLoad = function usePreparedNotesLoad(
    options: UsePreparedNotesLoadOptions,
  ): void {
    const loadKey = `${options.collectionId}:${options.loadingCollections}:${options.loadAttempt}`,
      [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>();

    if (preparedLoadKey === loadKey) {
      return;
    }
    setPreparedLoadKey(loadKey);
    if (!options.loadingCollections) {
      if (Number.isInteger(options.collectionId)) {
        options.setLoading(true);
        options.setLoadError("");
      } else {
        options.setLoading(false);
        options.setNotes([]);
      }
    }
  },
  // The rail's collection badge is painted from the collections list, which is
  // Only read at boot. This table owns the authoritative rows for the open
  // Collection, so each landed list reports its size back: adding, deleting or
  // Moving a note otherwise left the badge on its boot-time count. The owner
  // Marker keeps a list left over from the previous collection from landing on
  // The new one during a switch.
  useNotesCountEffect = function useNotesCountEffect({
    collectionId,
    notes,
    notesCollectionIdRef,
    onNoteCountChange,
  }: UseNotesCountEffectOptions): void {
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
  createBumpCollectionNoteCount = function createBumpCollectionNoteCount(
    options: UseTableNotesOptions,
  ): UseTableNotesResult["bumpCollectionNoteCount"] {
    return function bumpCollectionNoteCount(
      destinationCollectionId: number,
      delta: number,
    ): void {
      const destination =
        options.collections.find(
          (entry) => entry.id === destinationCollectionId,
        ) ?? undefined;

      if (destination) {
        options.onNoteCountChange?.(
          destinationCollectionId,
          destination.note_count + delta,
        );
      }
    };
  },
  createPreparedNotesLoadOptions = function createPreparedNotesLoadOptions(
    options: UseTableNotesOptions,
    state: NotesStateView,
  ): UsePreparedNotesLoadOptions {
    return {
      collectionId: options.collectionId,
      loadAttempt: state.loadAttempt,
      loadingCollections: options.loadingCollections,
      setLoadError: state.setLoadError,
      setLoading: state.setLoading,
      setNotes: state.setNotes,
    };
  },
  createNotesCountEffectOptions = function createNotesCountEffectOptions(
    options: UseTableNotesOptions,
    state: NotesStateView,
  ): UseNotesCountEffectOptions {
    return {
      collectionId: options.collectionId,
      notes: state.notes,
      notesCollectionIdRef: state.notesCollectionIdRef,
      onNoteCountChange: options.onNoteCountChange,
    };
  },
  createTableNotesResult = function createTableNotesResult(
    state: NotesStateView,
    bumpCollectionNoteCount: UseTableNotesResult["bumpCollectionNoteCount"],
  ): UseTableNotesResult {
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
  },
  // The Table screen's rows: the fetch, its retry, the owner marker that says
  // Which collection the list belongs to, and the count the rail's badge reads.
  useTableNotes = function useTableNotes(
    options: UseTableNotesOptions,
  ): UseTableNotesResult {
    const state = useNotesState({
        collectionId: options.collectionId,
        loadingCollections: options.loadingCollections,
      }),
      bumpCollectionNoteCount = createBumpCollectionNoteCount(options);

    usePreparedNotesLoad(createPreparedNotesLoadOptions(options, state));
    useNotesCountEffect(createNotesCountEffectOptions(options, state));
    return createTableNotesResult(state, bumpCollectionNoteCount);
  };

export default useTableNotes;
