import { useMemo } from "react";
import type { Collection, Note } from "../types/domain";

interface CollectionOption {
  label: string;
  value: string;
}

interface UseAllNotesCountsOptions {
  collections: Collection[];
  notes: Note[];
  shownCount: number;
}

let noteCountLabel = function noteCountLabel(count: number): string {
    return `${count} ${count === 1 ? "note" : "notes"}`;
  },
  collectionCountLabel = function collectionCountLabel(count: number): string {
    return `${count} ${count === 1 ? "collection" : "collections"}`;
  };

// The counts above the card and the collection picker's options, both derived
// From the fetched library.
export const useAllNotesCounts = function useAllNotesCounts({
  collections,
  notes,
  shownCount,
}: UseAllNotesCountsOptions) {
  const totalCount = notes.length,
    collectionCount = collections.length,
    countsByCollection = useMemo<Map<number, number>>(() => {
      const counts = new Map<number, number>();

      notes.forEach((note) => {
        counts.set(
          note.collection_id,
          (counts.get(note.collection_id) ?? 0) + 1,
        );
      });

      return counts;
    }, [notes]);
  {
    const collectionOptions = useMemo<CollectionOption[]>(
      () => [
        {
          label: `All collections (${totalCount})`,
          value: "",
        },
        ...collections.map((collection) => ({
          label: `${collection.name} (${countsByCollection.get(collection.id) ?? 0})`,
          value: String(collection.id),
        })),
      ],
      [collections, countsByCollection, totalCount],
    );

    return {
      collectionCount,
      collectionOptions,
      countText: (hasActiveFilters: boolean) =>
        hasActiveFilters
          ? `${shownCount} of ${noteCountLabel(totalCount)}`
          : noteCountLabel(totalCount),
      scopeText:
        collectionCount === 1
          ? "in 1 collection"
          : `across ${collectionCountLabel(collectionCount)}`,
      totalCount,
    };
  }
};
