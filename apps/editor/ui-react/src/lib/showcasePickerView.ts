import type {
  FilterCondition,
  Note,
  SortDirection,
  TableColumn,
} from "../types/domain";
import { getTableColumn } from "./tableColumns";
import {
  filterNotesByConditions,
  noteOrderValue,
  sortNotesBySort,
} from "./noteView";

// The Showcase note picker's own column model: the Table's filterable fields
// Plus the cross-collection scope the picker owns. Sharing the condition model
// With the Table keeps Add/Replace, ranges, commas and negation identical,
// While the picker reads notes that only carry this projection.
const PICKER_COLUMN_BASE: TableColumn = {
    key: "",
    label: "",
    kind: "data",
    width: null,
    align: "left",
    sortable: true,
    sticky: false,
    hideable: true,
    filterable: true,
    matchMode: "includes",
    multiple: false,
    normalize: null,
    isTags: false,
    slideshowFilter: false,
    sortValue: null,
  },
  pickerColumn = (
    key: string,
    label: string,
    overrides: PickerColumnOverrides = {},
  ): TableColumn => {
    const base = getTableColumn(key) ?? PICKER_COLUMN_BASE;

    return {
      ...base,
      key,
      label,
      sortable: true,
      filterable: true,
      matchMode: (overrides.matchMode ??
        base.matchMode ??
        "includes") as TableColumn["matchMode"],
      multiple: false,
      normalize: base.normalize ?? null,
      isTags: base.isTags,
      sortValue: overrides.sortValue ?? base.sortValue ?? null,
    };
  },
  pickerColumns: readonly TableColumn[] = [
    pickerColumn("collection_name", "Collection", {
      sortValue: (note) =>
        Number.isFinite(Number(note.collection_order))
          ? Number(note.collection_order)
          : null,
    }),
    // The picker keeps the catalog-family rule it has always used: 22 matches
    // 22a but never 220, and a letters-only base is a prefix (M, M1, MA).
    pickerColumn("catalog_number", "Catalog #", {
      matchMode: "catalogFamily",
    }),
    pickerColumn("denomination", "Denomination"),
    pickerColumn("issue_date", "Date"),
    pickerColumn("grading_company", "Company"),
    pickerColumn("grade", "Grade"),
    pickerColumn("serial", "Serial"),
    pickerColumn("tags", "Tags"),
  ],
  defaultPickerSortKey = "default",
  // Default order is the collection order from `getAllNotes`, then each
  // Collection's own display order. Reversing it flips both levels; the
  // Direction control stays live so the default list can be reversed too.
  compareDefaultOrder = function compareDefaultOrder(
    left: Note,
    right: Note,
  ): number {
    const leftCollection = Number(left.collection_order),
      rightCollection = Number(right.collection_order),
      leftOrder = Number.isFinite(leftCollection)
        ? leftCollection
        : Number.MAX_SAFE_INTEGER,
      rightOrder = Number.isFinite(rightCollection)
        ? rightCollection
        : Number.MAX_SAFE_INTEGER;

    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }

    return noteOrderValue(left) - noteOrderValue(right) || left.id - right.id;
  },
  // Choosing a field replaces the default order, so an explicit Date sort reads
  // As a date sort rather than "owned, then date". Owned-first belongs to the
  // Default order only; a chosen field takes over completely.
  applyPickerView = function applyPickerView(
    noteList: Note[],
    {
      conditions = [],
      ownedFirst = false,
      sortDirection = "asc",
      sortKey = defaultPickerSortKey,
    }: {
      conditions?: FilterCondition[];
      ownedFirst?: boolean;
      sortDirection?: SortDirection;
      sortKey?: string;
    } = {},
  ): Note[] {
    const filtered = filterNotesByConditions(
      noteList,
      conditions,
      pickerColumns,
      { columns: pickerColumns },
    );

    if (sortKey !== defaultPickerSortKey) {
      return sortNotesBySort(filtered, sortKey, sortDirection, {
        columns: pickerColumns,
      });
    }

    {
      const ordered = [...filtered].sort(compareDefaultOrder);

      if (sortDirection === "desc") {
        ordered.reverse();
      }

      if (!ownedFirst) {
        return ordered;
      }

      return ordered.sort(
        (left, right) =>
          Number(Boolean(right.owned)) - Number(Boolean(left.owned)),
      );
    }
  };
export { pickerColumns, defaultPickerSortKey };

interface PickerColumnOverrides {
  matchMode?: TableColumn["matchMode"];
  sortValue?: ((note: Note) => number | null) | null;
}

export { applyPickerView };
