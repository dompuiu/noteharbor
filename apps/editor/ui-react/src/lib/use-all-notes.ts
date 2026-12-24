import type DomainTypes from "../types/domain";
import apiModule from "./api";
import connectionModule from "./connection";
import noteFieldsModule from "./note-fields";
import useAsyncResource from "./use-async-resource";

interface UseAllNotesOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly loadingCollections: boolean;
}

interface AllNotesState {
  readonly loadError: string;
  readonly notes: readonly DomainTypes.Note[];
  readonly notesLoading: boolean;
  readonly reload: () => void;
  readonly reloadToken: number;
}

interface AllNotesResourceOptions {
  readonly errorFallback: string;
  readonly initial: readonly DomainTypes.Note[];
  readonly ready: boolean;
  readonly suppressError: (error: unknown) => boolean;
}

// The All notes list: one fetch across every collection, its retry token, and
// The connection failure the shell owns instead of this screen.
const { allNotesListFields } = noteFieldsModule,
  { getAllNotes } = apiModule,
  { reportConnectionFailure } = connectionModule,
  loadAllNotes = async function loadAllNotes(
    collections: readonly DomainTypes.Collection[],
  ): Promise<readonly DomainTypes.Note[]> {
    const payload = await getAllNotes(collections, allNotesListFields);
    return payload.notes;
  },
  loadNotesForCollections = async function loadNotesForCollections(
    collections: readonly DomainTypes.Collection[],
  ): Promise<readonly DomainTypes.Note[] | undefined> {
    if (collections.length > 0) {
      return loadAllNotes(collections);
    }
    return undefined;
  },
  errorReason = function errorReason(error: unknown): unknown {
    if (Error.isError(error) && "reason" in error) {
      return error.reason;
    }
    return undefined;
  },
  doesSuppressAllNotesError = function doesSuppressAllNotesError(
    error: unknown,
  ): boolean {
    return reportConnectionFailure(errorReason(error));
  },
  allNotesResourceOptions = function allNotesResourceOptions(
    areCollectionsLoading: boolean,
    collectionsError: string,
  ): AllNotesResourceOptions {
    return {
      errorFallback: "Request failed.",
      initial: [],
      // A collections failure owns the screen's error card; the notes it
      // Loaded before stay in place, so the table returns with the retry.
      ready: !areCollectionsLoading && !collectionsError,
      suppressError: doesSuppressAllNotesError,
    };
  },
  createAllNotesLoader = function createAllNotesLoader(
    collections: readonly DomainTypes.Collection[],
  ): () => Promise<readonly DomainTypes.Note[] | undefined> {
    return async function loadCurrentNotes(): Promise<
      readonly DomainTypes.Note[] | undefined
    > {
      return loadNotesForCollections(collections);
    };
  },
  useAllNotes = function useAllNotes({
    collections,
    collectionsError,
    loadingCollections,
  }: UseAllNotesOptions): AllNotesState {
    const {
      data: notes,
      error: loadError,
      loading: notesLoading,
      reload,
      reloadToken,
    } = useAsyncResource(
      createAllNotesLoader(collections),
      [collections],
      allNotesResourceOptions(loadingCollections, collectionsError),
    );

    return { loadError, notes, notesLoading, reload, reloadToken };
  };

export default useAllNotes;
