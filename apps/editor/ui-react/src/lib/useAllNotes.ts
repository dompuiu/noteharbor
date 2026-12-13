import { useEffect, useState } from "react";
import { getAllNotes } from "./api";
import { allNotesListFields } from "./noteFields";
import { reportConnectionFailure } from "./connection";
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
  const [notes, setNotes] = useState<Note[]>([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    if (loadingCollections || collectionsError) {
      return undefined;
    }

    if (!collections.length) {
      setNotes([]);
      setNotesLoading(false);
      setLoadError("");
      return undefined;
    }

    setNotesLoading(true);
    setLoadError("");

    getAllNotes(collections, allNotesListFields)
      .then((payload) => {
        if (!cancelled) {
          setNotes(payload.notes ?? []);
        }
      })
      .catch((error) => {
        if (cancelled || reportConnectionFailure(error?.reason)) {
          return;
        }

        setLoadError(error?.message ?? "Request failed.");
      })
      .finally(() => {
        if (!cancelled) {
          setNotesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [collections, collectionsError, loadingCollections, reloadToken]);

  function retry() {
    setReloadToken((current) => current + 1);
  }

  return { loadError, notes, notesLoading, reload: retry, reloadToken };
}
