import type DomainTypes from "../types/domain";
import noteViewFiltersModule from "./note-view-filters";
import noteViewValuesModule from "./note-view-values";
import tableColumnsModule from "./table-columns";

type ColumnLookup = (key: string) => DomainTypes.TableColumn | undefined;

interface SortEntry {
  readonly note: DomainTypes.Note;
  readonly text: string;
  readonly value: number | undefined;
}

interface SortNotesOptions {
  readonly columns?: readonly DomainTypes.TableColumn[];
  readonly direction: DomainTypes.SortDirection;
  readonly key: string;
}

interface SortEntriesOptions {
  readonly getColumn: ColumnLookup;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string;
}

// One shared collator: same result as String.localeCompare with these
// Options, without rebuilding the collator on every comparison.
const { valueToString } = noteViewValuesModule,
  { makeColumnLookup } = noteViewFiltersModule,
  { defaultSortKey, validSortKeys } = tableColumnsModule,
  rowSortCollator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  }),
  collectionSortOrder = function collectionSortOrder(
    note: DomainTypes.Note,
  ): number {
    const value = Number(note.collection_order);
    if (Number.isFinite(value)) {
      return value;
    }
    return Number.MAX_SAFE_INTEGER;
  },
  noteOrderValue = function noteOrderValue(note: DomainTypes.Note): number {
    const value = Number(note.display_order);
    if (Number.isFinite(value)) {
      return value;
    }
    return Number.MAX_SAFE_INTEGER;
  },
  // The All notes screen's collection sort: collection sidebar order, then each
  // Collection's own note order. Direction reverses only the collection blocks,
  // So descending still reads naturally inside a collection.
  sortNotesByCollection = function sortNotesByCollection(
    noteList: readonly DomainTypes.Note[],
    direction: DomainTypes.SortDirection,
  ): readonly DomainTypes.Note[] {
    const sortedNotes = [...noteList];
    sortedNotes.sort((left, right) => {
      const leftOrder = collectionSortOrder(left),
        rightOrder = collectionSortOrder(right);

      if (leftOrder !== rightOrder) {
        if (direction === "desc") {
          return rightOrder - leftOrder;
        }
        return leftOrder - rightOrder;
      }

      return noteOrderValue(left) - noteOrderValue(right) || left.id - right.id;
    });
    return sortedNotes;
  },
  isMissingSortValue = function isMissingSortValue(
    value: number | undefined,
  ): boolean {
    return value === undefined || Number.isNaN(value);
  },
  resolveSortDirection = function resolveSortDirection(
    direction: DomainTypes.SortDirection,
  ): DomainTypes.SortDirection {
    if (direction === "desc") {
      return "desc";
    }
    return "asc";
  },
  resolveSortKey = function resolveSortKey(
    key: string,
    columns: readonly DomainTypes.TableColumn[] | undefined,
    getColumn: ColumnLookup,
  ): string {
    const candidate = getColumn(key);

    if (candidate === undefined || !candidate.sortable) {
      return defaultSortKey;
    }
    if (!columns && !validSortKeys.has(key)) {
      return defaultSortKey;
    }
    return key;
  },
  compareDefaultSort = function compareDefaultSort(
    left: DomainTypes.Note,
    right: DomainTypes.Note,
    sortDirection: DomainTypes.SortDirection,
  ): number {
    const orderResult = noteOrderValue(left) - noteOrderValue(right),
      result = orderResult || left.id - right.id;

    if (sortDirection === "asc") {
      return result;
    }
    return -result;
  },
  resolveSortValue = function resolveSortValue(
    sortValue: DomainTypes.TableColumn["sortValue"],
    note: DomainTypes.Note,
  ): number | undefined {
    if (sortValue) {
      return sortValue(note);
    }
    return undefined;
  },
  decorateSortEntry = function decorateSortEntry({
    getColumn,
    note,
    sortKey,
    sortValue,
  }: {
    readonly getColumn: ColumnLookup;
    readonly note: DomainTypes.Note;
    readonly sortKey: string;
    readonly sortValue: DomainTypes.TableColumn["sortValue"];
  }): SortEntry {
    return {
      note,
      text: valueToString(note, sortKey, getColumn).toLowerCase(),
      value: resolveSortValue(sortValue, note),
    };
  },
  compareTextDirection = function compareTextDirection(
    leftText: string,
    rightText: string,
    sortDirection: DomainTypes.SortDirection,
  ): number {
    const result = rowSortCollator.compare(leftText, rightText);
    if (sortDirection === "asc") {
      return result;
    }
    return -result;
  },
  compareResolvedSortValues = function compareResolvedSortValues(
    left: SortEntry,
    right: SortEntry,
    sortDirection: DomainTypes.SortDirection,
  ): number {
    let result = 0;
    if (left.value === right.value) {
      result = rowSortCollator.compare(left.text, right.text);
    } else {
      result = Number(left.value) - Number(right.value);
    }

    if (sortDirection === "asc") {
      return result;
    }
    return -result;
  },
  // Both unreadable values fall back to the printed text, in the same
  // Direction, so a column of free-form values still reverses. An unreadable
  // Value is an absence, not a smallest value: it sits at the end in both
  // Directions instead of leading "sorted by date".
  compareMissingSortValues = function compareMissingSortValues(
    left: SortEntry,
    right: SortEntry,
    sortDirection: DomainTypes.SortDirection,
  ): number | undefined {
    const isLeftMissing = isMissingSortValue(left.value),
      isRightMissing = isMissingSortValue(right.value);

    if (isLeftMissing && isRightMissing) {
      return compareTextDirection(left.text, right.text, sortDirection);
    }
    if (isLeftMissing) {
      return 1;
    }
    if (isRightMissing) {
      return -1;
    }
    return undefined;
  },
  compareSortEntries = function compareSortEntries(
    left: SortEntry,
    right: SortEntry,
    sortDirection: DomainTypes.SortDirection,
  ): number {
    const missingResult = compareMissingSortValues(left, right, sortDirection);

    if (missingResult !== undefined) {
      return missingResult;
    }
    return compareResolvedSortValues(left, right, sortDirection);
  },
  sortDefaultNotes = function sortDefaultNotes(
    noteList: readonly DomainTypes.Note[],
    sortDirection: DomainTypes.SortDirection,
  ): readonly DomainTypes.Note[] {
    const sortedNotes = [...noteList];
    sortedNotes.sort((left, right) =>
      compareDefaultSort(left, right, sortDirection),
    );
    return sortedNotes;
  },
  sortDecoratedEntries = function sortDecoratedEntries(
    noteList: readonly DomainTypes.Note[],
    { getColumn, sortDirection, sortKey }: SortEntriesOptions,
  ): readonly SortEntry[] {
    const sortValue = getColumn(sortKey)?.sortValue ?? undefined,
      decorated = noteList.map((note) =>
        decorateSortEntry({ getColumn, note, sortKey, sortValue }),
      );

    decorated.sort((left, right) =>
      compareSortEntries(left, right, sortDirection),
    );
    return decorated;
  },
  sortNotesBySort = function sortNotesBySort(
    noteList: readonly DomainTypes.Note[],
    { columns, direction, key }: SortNotesOptions,
  ): readonly DomainTypes.Note[] {
    const getColumn = makeColumnLookup(columns),
      sortKey = resolveSortKey(key, columns, getColumn),
      sortDirection = resolveSortDirection(direction);

    if (sortKey === defaultSortKey) {
      return sortDefaultNotes(noteList, sortDirection);
    }

    return sortDecoratedEntries(noteList, {
      getColumn,
      sortDirection,
      sortKey,
    }).map((entry) => entry.note);
  },
  noteViewSortModule = {
    noteOrderValue,
    sortNotesByCollection,
    sortNotesBySort,
  };

export default noteViewSortModule;
