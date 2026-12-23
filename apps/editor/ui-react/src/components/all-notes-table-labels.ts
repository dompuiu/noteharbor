import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "../lib/all-notes-columns";
import tableColumnsModule from "../lib/table-columns";

const { allNotesDefaultSortKey } = allNotesColumnsModule,
  { getTableColumn } = tableColumnsModule,
  noteCountLabel = function noteCountLabel(count: number): string {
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
  allNotesSortLabel = function allNotesSortLabel(sortKey: string): string {
    if (sortKey === allNotesDefaultSortKey) {
      return "Collection";
    }
    return getTableColumn(sortKey)?.label ?? "#";
  },
  allNotesSortWord = function allNotesSortWord(
    sortDirection: DomainTypes.SortDirection,
  ): string {
    if (sortDirection === "asc") {
      return "ascending";
    }
    return "descending";
  },
  allNotesSortStatus = function allNotesSortStatus(
    sortKey: string | undefined,
    sortDirection: DomainTypes.SortDirection,
    sortLabel: string,
  ): string {
    if (sortKey === undefined || sortKey.length === 0) {
      return "";
    }
    return ` · sorted by ${sortLabel} ${allNotesSortWord(sortDirection)}`;
  },
  allNotesTableLabelsModule = {
    allNotesSortLabel,
    allNotesSortStatus,
    collectionCountLabel,
    noteCountLabel,
  };

export default allNotesTableLabelsModule;
