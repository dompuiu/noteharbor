/* oxlint-disable typescript/prefer-readonly-parameter-types, import/no-named-export -- All-notes model reads a ReadonlyMap of collection counts and exports its public types beside the default object. */
import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "./all-notes-columns";
import tableColumnsModule from "./table-columns";

interface CollectionOption {
  readonly label: string;
  readonly value: string;
}

interface AllNotesCounts {
  readonly collectionCount: number;
  readonly collectionOptions: readonly CollectionOption[];
  readonly countText: (hasActiveFilters: boolean) => string;
  readonly scopeText: string;
  readonly totalCount: number;
}

interface CountsOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly notes: readonly DomainTypes.Note[];
  readonly shownCount: number;
}

const { allNotesDefaultSortKey } = allNotesColumnsModule,
  { getTableColumn } = tableColumnsModule,
  noteCountLabel = function noteCountLabel(count: number): string {
    if (count === 1) {
      return "1 note";
    }
    return `${String(count)} notes`;
  },
  collectionCountLabel = function collectionCountLabel(count: number): string {
    if (count === 1) {
      return "1 collection";
    }
    return `${String(count)} collections`;
  },
  allNotesSortLabel = function allNotesSortLabel(sortKey: string): string {
    if (sortKey !== allNotesDefaultSortKey) {
      return getTableColumn(sortKey)?.label ?? "#";
    }
    return "Collection";
  },
  allNotesSortWord = function allNotesSortWord(
    sortDirection: DomainTypes.SortDirection,
  ): string {
    if (sortDirection !== "asc") {
      return "descending";
    }
    return "ascending";
  },
  allNotesSortStatus = function allNotesSortStatus(
    sortKey: string | undefined,
    sortDirection: DomainTypes.SortDirection,
    sortLabel: string,
  ): string {
    if (sortKey === undefined || sortKey.length === 0) {
      return "";
    }
    const sortWord = allNotesSortWord(sortDirection);
    return ` · sorted by ${sortLabel} ${sortWord}`;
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
    counts: ReadonlyMap<number, number>,
    totalCount: number,
  ): readonly CollectionOption[] {
    return [
      { label: `All collections (${String(totalCount)})`, value: "" },
      ...collections.map((collection) => {
        const count = counts.get(collection.id) ?? 0;
        return {
          label: `${collection.name} (${String(count)})`,
          value: String(collection.id),
        };
      }),
    ];
  },
  scopeTextFor = function scopeTextFor(collectionCount: number): string {
    if (collectionCount === 1) {
      return "in 1 collection";
    }
    return `across ${collectionCountLabel(collectionCount)}`;
  },
  countTextFor = function countTextFor(
    shownCount: number,
    totalCount: number,
  ): (hasActiveFilters: boolean) => string {
    return function countText(hasActiveFilters: boolean): string {
      if (hasActiveFilters) {
        return `${String(shownCount)} of ${noteCountLabel(totalCount)}`;
      }
      return noteCountLabel(totalCount);
    };
  },
  countsFor = function countsFor(
    options: Readonly<CountsOptions>,
  ): AllNotesCounts {
    const totalCount = options.notes.length,
      collectionCount = options.collections.length,
      counts = countNotesByCollection(options.notes),
      collectionOptions = collectionOptionsFor(
        options.collections,
        counts,
        totalCount,
      );
    return {
      collectionCount,
      collectionOptions,
      countText: countTextFor(options.shownCount, totalCount),
      scopeText: scopeTextFor(collectionCount),
      totalCount,
    };
  },
  allNotesSummary = function allNotesSummary(options: {
    readonly collectionCount: number;
    readonly findStatus: string;
    readonly noteCount: number;
    readonly sortDirection: DomainTypes.SortDirection;
    readonly sortKey: string | undefined;
    readonly totalCount: number;
  }): string {
    const effectiveSort = options.sortKey ?? allNotesDefaultSortKey,
      sortLabel = allNotesSortLabel(effectiveSort);
    return `Showing ${String(options.noteCount)} of ${noteCountLabel(options.totalCount)} across ${collectionCountLabel(options.collectionCount)}${allNotesSortStatus(options.sortKey, options.sortDirection, sortLabel)}${options.findStatus}`;
  },
  allNotesTableStateKey = "allNotes",
  allNotesScreenModel = {
    allNotesScreenStorageKey: allNotesTableStateKey,
    allNotesSortLabel,
    allNotesSortStatus,
    allNotesSortWord,
    allNotesSummary,
    collectionCountLabel,
    collectionOptionsFor,
    countNotesByCollection,
    countsFor,
    noteCountLabel,
  };

export default allNotesScreenModel;
