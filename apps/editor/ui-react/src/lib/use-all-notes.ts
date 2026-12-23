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
  useAllNotes = function useAllNotes({
    collections,
    collectionsError,
    loadingCollections,
  }: UseAllNotesOptions): {
    loadError: string;
    notes: readonly DomainTypes.Note[];
    notesLoading: boolean;
    reload: () => void;
    reloadToken: number;
  } {
    const {
      data: notes,
      error: loadError,
      loading: notesLoading,
      reload,
      reloadToken,
    } = useAsyncResource<readonly DomainTypes.Note[]>(
      async (): Promise<readonly DomainTypes.Note[] | undefined> => {
        if (collections.length > 0) {
          const loadedNotes = await loadAllNotes(collections);
          return loadedNotes;
        }
        return undefined;
      },
      [collections],
      {
        errorFallback: "Request failed.",
        initial: [],
        // A collections failure owns the screen's error card; the notes it
        // Loaded before stay in place, so the table returns with the retry.
        ready: !loadingCollections && !collectionsError,
        suppressError: (error) => {
          const returnValue = reportConnectionFailure(
            (function readReason(): unknown {
              if (Error.isError(error) && "reason" in error) {
                return error.reason;
              }
              return undefined;
            })(),
          );
          return returnValue;
        },
      },
    );

    return { loadError, notes, notesLoading, reload, reloadToken };
  };

export default useAllNotes;
