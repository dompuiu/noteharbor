import type DomainTypes from "../types/domain";
import { useMemo } from "react";

interface CollectionOption {
  label: string;
  value: string;
}

interface UseAllNotesCountsOptions {
  collections: DomainTypes.Collection[];
  notes: DomainTypes.Note[];
  shownCount: number;
}

// The counts above the card and the collection picker's options, both derived
// From the fetched library.
const noteCountLabel = function noteCountLabel(count: number): string {
    let text;
    if (count === 1) {
      text = "note";
    } else {
      text = "notes";
    }
    return `${count} ${text}`;
  },
  collectionCountLabel = function collectionCountLabel(count: number): string {
    let text;
    if (count === 1) {
      text = "collection";
    } else {
      text = "collections";
    }
    return `${count} ${text}`;
  },
  useAllNotesCounts = function useAllNotesCounts({
    collections,
    notes,
    shownCount,
  }: UseAllNotesCountsOptions) {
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

      let scopeTextValue;
      if (collectionCount === 1) {
        scopeTextValue = "in 1 collection";
      } else {
        scopeTextValue = `across ${collectionCountLabel(collectionCount)}`;
      }
      return {
        collectionCount,
        collectionOptions,
        countText: (hasActiveFilters: boolean) => {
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
