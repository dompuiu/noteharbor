import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

// The Showcase note picker's own column model: the Table's filterable fields
// Plus the cross-collection scope the picker owns. Sharing the condition model
// With the Table keeps Add/Replace, ranges, commas and negation identical,
// While the picker reads notes that only carry this projection.
const { filterNotesByConditions, noteOrderValue, sortNotesBySort } =
    noteViewModule,
  { getTableColumn } = tableColumnsModule,
  PICKER_COLUMN_BASE: DomainTypes.TableColumn = {
    align: "left",
    filterable: true,
    hideable: true,
    isTags: false,
    key: "",
    kind: "data",
    label: "",
    matchMode: "includes",
    multiple: false,
    normalize: undefined,
    slideshowFilter: false,
    sortValue: undefined,
    sortable: true,
    sticky: false,
    width: undefined,
  },
  pickerColumn = (
    key: string,
    label: string,
    overrides: PickerColumnOverrides = {},
  ): DomainTypes.TableColumn => {
    const base = getTableColumn(key) ?? PICKER_COLUMN_BASE;

    return {
      ...base,
      filterable: true,
      isTags: base.isTags,
      key,
      label,
      matchMode: overrides.matchMode ?? base.matchMode ?? "includes",
      multiple: false,
      normalize: base.normalize ?? undefined,
      sortValue: overrides.sortValue ?? base.sortValue ?? undefined,
      sortable: true,
    };
  },
  pickerColumns: readonly DomainTypes.TableColumn[] = [
    pickerColumn("collection_name", "Collection", {
      sortValue: (note) => {
        if (Number.isFinite(Number(note.collection_order))) {
          return Number(note.collection_order);
        }
        return undefined;
      },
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
  collectionOrder = function collectionOrder(note: DomainTypes.Note): number {
    const value = Number(note.collection_order);
    if (Number.isFinite(value)) {
      return value;
    }
    return Number.MAX_SAFE_INTEGER;
  },
  compareDefaultOrder = function compareDefaultOrder(
    left: DomainTypes.Note,
    right: DomainTypes.Note,
  ): number {
    const leftOrder = collectionOrder(left),
      rightOrder = collectionOrder(right);

    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }

    return noteOrderValue(left) - noteOrderValue(right) || left.id - right.id;
  },
  orderDefaultPickerNotes = function orderDefaultPickerNotes(
    notes: DomainTypes.Note[],
    sortDirection: DomainTypes.SortDirection,
    ownedFirst: boolean,
  ): DomainTypes.Note[] {
    const ordered = [...notes];
    ordered.sort(compareDefaultOrder);

    if (sortDirection === "desc") {
      ordered.reverse();
    }

    if (!ownedFirst) {
      return ordered;
    }

    ordered.sort(
      (left, right) =>
        Number(Boolean(right.owned)) - Number(Boolean(left.owned)),
    );
    return ordered;
  },
  // Choosing a field replaces the default order, so an explicit Date sort reads
  // As a date sort rather than "owned, then date". Owned-first belongs to the
  // Default order only; a chosen field takes over completely.
  applyPickerView = function applyPickerView(
    noteList: DomainTypes.Note[],
    {
      conditions = [],
      ownedFirst = false,
      sortDirection = "asc",
      sortKey = defaultPickerSortKey,
    }: {
      conditions?: DomainTypes.FilterCondition[];
      ownedFirst?: boolean;
      sortDirection?: DomainTypes.SortDirection;
      sortKey?: string;
    } = {},
  ): DomainTypes.Note[] {
    const filtered = filterNotesByConditions(noteList, conditions, {
      columns: pickerColumns,
      searchColumns: pickerColumns,
    });

    if (sortKey !== defaultPickerSortKey) {
      return sortNotesBySort(filtered, {
        columns: pickerColumns,
        direction: sortDirection,
        key: sortKey,
      });
    }

    return orderDefaultPickerNotes(filtered, sortDirection, ownedFirst);
  },
  showcasePickerViewModule = {
    applyPickerView,
    defaultPickerSortKey,
    pickerColumns,
  };

interface PickerColumnOverrides {
  matchMode?: DomainTypes.TableColumn["matchMode"];
  sortValue?: (note: DomainTypes.Note) => number | undefined;
}

export default showcasePickerViewModule;
