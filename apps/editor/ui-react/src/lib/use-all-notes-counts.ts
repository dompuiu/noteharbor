import type DomainTypes from "../types/domain";
import { useMemo } from "react";

interface CollectionOption {
  readonly label: string;
  readonly value: string;
}

interface NoteCountByCollection {
  readonly get: (collectionId: number) => number | undefined;
}

interface AllNotesCounts {
  readonly collectionCount: number;
  readonly collectionOptions: CollectionOption[];
  readonly countText: (hasActiveFilters: boolean) => string;
  readonly scopeText: string;
  readonly totalCount: number;
}

interface UseAllNotesCountsOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly notes: readonly DomainTypes.Note[];
  readonly shownCount: number;
}

// The counts above the card and the collection picker's options, both derived
// From the fetched library.
const noteCountLabel = function noteCountLabel(count: number): string {
    if (count === 1) {
      return "1 note";
    }
    return `${count} notes`;
  },
  collectionCountLabel = function collectionCountLabel(count: number): string {
    if (count === 1) {
      return "1 collection";
    }
    return `${count} collections`;
  },
  countNotesByCollection = function countNotesByCollection(
    notes: readonly DomainTypes.Note[],
  ): Map<number, number> {
    const counts = new Map<number, number>();

    for (const note of notes) {
      counts.set(note.collection_id, (counts.get(note.collection_id) ?? 0) + 1);
    }
    return counts;
  },
  collectionOptionsFor = function collectionOptionsFor(
    collections: readonly DomainTypes.Collection[],
    countsByCollection: NoteCountByCollection,
    totalCount: number,
  ): CollectionOption[] {
    return [
      { label: `All collections (${totalCount})`, value: "" },
      ...collections.map((collection): CollectionOption => {
        const count = countsByCollection.get(collection.id) ?? 0;
        return {
          label: `${collection.name} (${count})`,
          value: String(collection.id),
        };
      }),
    ];
  },
  countTextFor = function countTextFor(
    shownCount: number,
    totalCount: number,
  ): (hasActiveFilters: boolean) => string {
    return (hasActiveFilters: boolean): string => {
      if (hasActiveFilters) {
        return `${shownCount} of ${noteCountLabel(totalCount)}`;
      }
      return noteCountLabel(totalCount);
    };
  },
  scopeTextFor = function scopeTextFor(collectionCount: number): string {
    if (collectionCount === 1) {
      return "in 1 collection";
    }
    return `across ${collectionCountLabel(collectionCount)}`;
  },
  useCollectionNoteCounts = function useCollectionNoteCounts(
    notes: readonly DomainTypes.Note[],
  ): Map<number, number> {
    return useMemo(() => countNotesByCollection(notes), [notes]);
  },
  useCollectionOptions = function useCollectionOptions(
    collections: readonly DomainTypes.Collection[],
    counts: NoteCountByCollection,
    totalCount: number,
  ): CollectionOption[] {
    return useMemo(
      () => collectionOptionsFor(collections, counts, totalCount),
      [collections, counts, totalCount],
    );
  },
  useAllNotesCounts = function useAllNotesCounts({
    collections,
    notes,
    shownCount,
  }: UseAllNotesCountsOptions): AllNotesCounts {
    const totalCount = notes.length,
      collectionCount = collections.length,
      counts = useCollectionNoteCounts(notes),
      options = useCollectionOptions(collections, counts, totalCount);

    return {
      collectionCount,
      collectionOptions: options,
      countText: countTextFor(shownCount, totalCount),
      scopeText: scopeTextFor(collectionCount),
      totalCount,
    };
  };

export default useAllNotesCounts;
