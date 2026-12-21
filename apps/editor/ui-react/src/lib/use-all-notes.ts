import type { Collection, Note } from "../types/domain";
import type { ApiError } from "../types/api";
import apiModule from "./api";
import connectionModule from "./connection";
import noteFieldsModule from "./note-fields";
import useAsyncResource from "./use-async-resource";

interface UseAllNotesOptions {
  collections: Collection[];
  collectionsError: string;
  loadingCollections: boolean;
}

// The All notes list: one fetch across every collection, its retry token, and
// The connection failure the shell owns instead of this screen.
const { allNotesListFields } = noteFieldsModule,
  { getAllNotes } = apiModule,
  { reportConnectionFailure } = connectionModule,
  useAllNotes = function useAllNotes({
    collections,
    collectionsError,
    loadingCollections,
  }: UseAllNotesOptions) {
    const {
      data: notes,
      error: loadError,
      loading: notesLoading,
      reload,
      reloadToken,
    } = useAsyncResource<Note[]>(
      () => {
        if (collections.length > 0) {
          return getAllNotes(collections, allNotesListFields).then(
            (payload) => payload.notes,
          );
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
        suppressError: (error) =>
          // An unreachable server is the shell's card, not this screen's: skip
          // The local message so the one recovery stays visible.
          reportConnectionFailure(
            (error as Partial<ApiError> | undefined)?.reason,
          ),
      },
    );

    return { loadError, notes, notesLoading, reload, reloadToken };
  };

export default useAllNotes;
