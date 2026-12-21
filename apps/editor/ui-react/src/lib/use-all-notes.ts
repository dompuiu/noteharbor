import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import connectionModule from "./connection";
import noteFieldsModule from "./note-fields";
import useAsyncResource from "./use-async-resource";

interface UseAllNotesOptions {
  collections: DomainTypes.Collection[];
  collectionsError: string;
  loadingCollections: boolean;
}

// The All notes list: one fetch across every collection, its retry token, and
// The connection failure the shell owns instead of this screen.
const { allNotesListFields } = noteFieldsModule,
  { getAllNotes } = apiModule,
  { reportConnectionFailure } = connectionModule,
  loadAllNotes = async function loadAllNotes(
    collections: DomainTypes.Collection[],
  ): Promise<DomainTypes.Note[]> {
    const payload = await getAllNotes(collections, allNotesListFields);
    return payload.notes;
  },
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
    } = useAsyncResource<DomainTypes.Note[]>(
      () => {
        if (collections.length > 0) {
          return loadAllNotes(collections);
        }
        return;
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
            (error as Partial<ApiTypes.ApiError> | undefined)?.reason,
          ),
      },
    );

    return { loadError, notes, notesLoading, reload, reloadToken };
  };

export default useAllNotes;
