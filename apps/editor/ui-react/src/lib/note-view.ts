import type DomainTypes from "../types/domain";
import noteViewConditionsModule from "./note-view-conditions";
import noteViewFiltersModule from "./note-view-filters";
import noteViewMarksModule from "./note-view-marks";
import noteViewSortModule from "./note-view-sort";
import tableColumnsModule from "./table-columns";

interface ApplyNoteViewOptions {
  readonly collectionId?: number;
  readonly collectionSortKey?: string;
  readonly conditions?: readonly DomainTypes.FilterCondition[];
  readonly searchColumns?: readonly DomainTypes.TableColumn[];
  readonly sortDirection?: DomainTypes.SortDirection;
  readonly sortKey?: string;
}

// Filtering, sorting, and URL-condition helpers shared by the Table screen,
// The All notes screen, and the Showcase note picker. The logic used to live
// In NotesTable.jsx; it moved here unchanged so every screen reads one
// Definition of filter and sort semantics.

const { addTagCondition, parseConditionsParameter, serializeConditions } =
    noteViewConditionsModule,
  { filterNotesByConditions } = noteViewFiltersModule,
  { marksForNote } = noteViewMarksModule,
  { noteOrderValue, sortNotesByCollection, sortNotesBySort } =
    noteViewSortModule,
  { dataColumns, defaultSortKey } = tableColumnsModule,
  // One composition for both note tables: optional collection scope, then the
  // Filter chips, then the order. `collectionSortKey` names the key that means
  // "group by collection" on the All notes screen; the Table screen leaves it
  // Null and sorts by its own display order.
  scopeNotesByCollection = function scopeNotesByCollection(
    noteList: readonly DomainTypes.Note[],
    collectionId: number | undefined,
  ): readonly DomainTypes.Note[] {
    if (collectionId === undefined) {
      return noteList;
    }
    return noteList.filter((note) => note.collection_id === collectionId);
  },
  sortViewedNotes = function sortViewedNotes(
    noteList: readonly DomainTypes.Note[],
    options: ApplyNoteViewOptions,
  ): readonly DomainTypes.Note[] {
    const { collectionSortKey, sortDirection = "asc", sortKey } = options;

    if (
      collectionSortKey !== undefined &&
      (sortKey === undefined || sortKey === collectionSortKey)
    ) {
      return sortNotesByCollection(noteList, sortDirection);
    }
    return sortNotesBySort(noteList, {
      direction: sortDirection,
      key: sortKey ?? defaultSortKey,
    });
  },
  applyNoteView = function applyNoteView(
    noteList: readonly DomainTypes.Note[],
    options: ApplyNoteViewOptions = {},
  ): readonly DomainTypes.Note[] {
    const {
        collectionId,
        conditions = [],
        searchColumns = dataColumns,
      } = options,
      filtered = filterNotesByConditions(
        scopeNotesByCollection(noteList, collectionId),
        conditions,
        { searchColumns },
      );

    return sortViewedNotes(filtered, options);
  },
  noteViewModule = {
    addTagCondition,
    applyNoteView,
    filterNotesByConditions,
    marksForNote,
    noteOrderValue,
    parseConditionsParam: parseConditionsParameter,
    serializeConditions,
    sortNotesBySort,
  };

export default noteViewModule;
