import type DomainTypes from "../types/domain";
import { useMemo } from "react";

interface CollectionOption {
  readonly label: string;
  readonly value: string;
}

interface UseAllNotesCountsOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly notes: readonly DomainTypes.Note[];
  readonly shownCount: number;
}

// The counts above the card and the collection picker's options, both derived
// From the fetched library.
const noteCountLabel = function noteCountLabel(count: number): string {
    let text = "notes";
    if (count === 1) {
      text = "note";
    }
    return `${count} ${text}`;
  },
  collectionCountLabel = function collectionCountLabel(count: number): string {
    let text = "collections";
    if (count === 1) {
      text = "collection";
    }
    return `${count} ${text}`;
  },
  useAllNotesCounts = function useAllNotesCounts({
    collections,
    notes,
    shownCount,
  }: UseAllNotesCountsOptions): {
    collectionCount: number;
    collectionOptions: CollectionOption[];
    countText: (hasActiveFilters: boolean) => string;
    scopeText: string;
    totalCount: number;
  } {
    const totalCount = notes.length,
      collectionCount = collections.length,
      countsByCollection = useMemo<Map<number, number>>(() => {
        const counts = new Map<number, number>();

        for (const note of notes) {
          counts.set(
            note.collection_id,
            (counts.get(note.collection_id) ?? 0) + 1,
          );
        }

        return counts;
      }, [notes]);
    {
      const collectionOptions = useMemo<CollectionOption[]>(() => {
        const returnValue = [
          {
            label: `All collections (${totalCount})`,
            value: "",
          },
          ...collections.map((collection) => {
            const returnValue = {
              label: `${collection.name} (${countsByCollection.get(collection.id) ?? 0})`,
              value: String(collection.id),
            };
            return returnValue;
          }),
        ];
        return returnValue;
      }, [collections, countsByCollection, totalCount]);

      let scopeTextValue = `across ${collectionCountLabel(collectionCount)}`;
      if (collectionCount === 1) {
        scopeTextValue = "in 1 collection";
      }
      return {
        collectionCount,
        collectionOptions,
        countText: (hasActiveFilters: boolean): string => {
          if (hasActiveFilters) {
            return `${shownCount} of ${noteCountLabel(totalCount)}`;
          }
          return noteCountLabel(totalCount);
        },
        scopeText: scopeTextValue,
        totalCount,
      };
    }
  };

export default useAllNotesCounts;
