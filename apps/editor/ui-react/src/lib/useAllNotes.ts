import { getAllNotes } from "./api";
import { allNotesListFields } from "./noteFields";
import { reportConnectionFailure } from "./connection";
import { useAsyncResource } from "./useAsyncResource";
import type { ApiError } from "../types/api";
import type { Collection, Note } from "../types/domain";

interface UseAllNotesOptions {
  collections: Collection[];
  collectionsError: string;
  loadingCollections: boolean;
}

// The All notes list: one fetch across every collection, its retry token, and
// the connection failure the shell owns instead of this screen.
export function useAllNotes({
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
    () =>
      collections.length
        ? getAllNotes(collections, allNotesListFields).then(
            (payload) => payload.notes ?? [],
          )
        : null,
    [collections],
    {
      initial: [],
      // A collections failure owns the screen's error card; the notes it
      // loaded before stay in place, so the table returns with the retry.
      ready: !loadingCollections && !collectionsError,
      errorFallback: "Request failed.",
      suppressError: (error) =>
        // An unreachable server is the shell's card, not this screen's: skip
        // the local message so the one recovery stays visible.
        reportConnectionFailure((error as Partial<ApiError> | null)?.reason),
    },
  );

  return { loadError, notes, notesLoading, reload, reloadToken };
}
