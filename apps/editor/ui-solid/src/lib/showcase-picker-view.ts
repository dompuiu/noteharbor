/* oxlint-disable eslint/max-lines-per-function -- The showcase-picker-view module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import noteViewModule from "./note-view";
import tableColumnsModule from "./table-columns";

// The Showcase note picker's own column model: the Table's filterable fields
// Plus the cross-collection scope the picker owns. Sharing the condition model
// With the Table keeps Add/Replace, ranges, commas and negation identical,
// While the picker reads notes that only carry this projection.
const {
    filterNotesByConditions: filterNotesByConditionsSolid,
    noteOrderValue: noteOrderValueSolid,
    sortNotesBySort: sortNotesBySortSolid,
  } = noteViewModule,
  { getTableColumn: getTableColumnSolid } = tableColumnsModule,
  PICKER_COLUMN_BASESolid: DomainTypes.TableColumn = {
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
  pickerColumnSolid = (
    keySolid: string,
    labelSolid: string,
    overridesSolid: PickerColumnOverrides = {},
  ): DomainTypes.TableColumn => {
    const baseSolid = getTableColumnSolid(keySolid) ?? PICKER_COLUMN_BASESolid;

    return {
      ...baseSolid,
      filterable: true,
      isTags: baseSolid.isTags,
      key: keySolid,
      label: labelSolid,
      matchMode: overridesSolid.matchMode ?? baseSolid.matchMode ?? "includes",
      multiple: false,
      normalize: baseSolid.normalize ?? undefined,
      sortValue: overridesSolid.sortValue ?? baseSolid.sortValue ?? undefined,
      sortable: true,
    };
  },
  pickerColumnsSolid: readonly DomainTypes.TableColumn[] = [
    pickerColumnSolid("collection_name", "Collection", {
      sortValue: (noteSolid): number | undefined => {
        if (Number.isFinite(Number(noteSolid.collection_order))) {
          return Number(noteSolid.collection_order);
        }
        return undefined;
      },
    }),
    // The picker keeps the catalog-family rule it has always used: 22 matches
    // 22a but never 220, and a letters-only base is a prefix (M, M1, MA).
    pickerColumnSolid("catalog_number", "Catalog #", {
      matchMode: "catalogFamily",
    }),
    pickerColumnSolid("denomination", "Denomination"),
    pickerColumnSolid("issue_date", "Date"),
    pickerColumnSolid("grading_company", "Company"),
    pickerColumnSolid("grade", "Grade"),
    pickerColumnSolid("serial", "Serial"),
    pickerColumnSolid("tags", "Tags"),
  ],
  defaultPickerSortKeySolid = "default",
  // Default order is the collection order from `getAllNotes`, then each
  // Collection's own display order. Reversing it flips both levels; the
  // Direction control stays live so the default list can be reversed too.
  collectionOrderSolid = function collectionOrderSolid(
    noteSolid: DomainTypes.Note,
  ): number {
    const valueSolid = Number(noteSolid.collection_order);
    if (Number.isFinite(valueSolid)) {
      return valueSolid;
    }
    return Number.MAX_SAFE_INTEGER;
  },
  compareDefaultOrderSolid = function compareDefaultOrderSolid(
    leftSolid: DomainTypes.Note,
    rightSolid: DomainTypes.Note,
  ): number {
    const leftOrderSolid = collectionOrderSolid(leftSolid),
      rightOrderSolid = collectionOrderSolid(rightSolid);

    if (leftOrderSolid !== rightOrderSolid) {
      return leftOrderSolid - rightOrderSolid;
    }

    return (
      noteOrderValueSolid(leftSolid) - noteOrderValueSolid(rightSolid) ||
      leftSolid.id - rightSolid.id
    );
  },
  orderDefaultPickerNotesSolid = function orderDefaultPickerNotesSolid(
    notesSolid: readonly DomainTypes.Note[],
    sortDirectionSolid: DomainTypes.SortDirection,
    isOwnedFirstSolid: boolean,
  ): readonly DomainTypes.Note[] {
    const orderedSolid = [...notesSolid];
    orderedSolid.sort(compareDefaultOrderSolid);

    if (sortDirectionSolid === "desc") {
      orderedSolid.reverse();
    }

    if (!isOwnedFirstSolid) {
      return orderedSolid;
    }

    orderedSolid.sort(
      (leftSolid, rightSolid) =>
        Number(rightSolid.owned) - Number(leftSolid.owned),
    );
    return orderedSolid;
  },
  // Choosing a field replaces the default order, so an explicit Date sort reads
  // As a date sort rather than "owned, then date". Owned-first belongs to the
  // Default order only; a chosen field takes over completely.
  sortPickerNotesSolid = function sortPickerNotesSolid(
    notesSolid: readonly DomainTypes.Note[],
    optionsSolid: PickerSortOptions,
  ): readonly DomainTypes.Note[] {
    const sortDirectionSolid = optionsSolid.sortDirection ?? "asc",
      sortKeySolid = optionsSolid.sortKey ?? defaultPickerSortKeySolid;

    if (sortKeySolid !== defaultPickerSortKeySolid) {
      return sortNotesBySortSolid(notesSolid, {
        columns: pickerColumnsSolid,
        direction: sortDirectionSolid,
        key: sortKeySolid,
      });
    }
    return orderDefaultPickerNotesSolid(
      notesSolid,
      sortDirectionSolid,
      optionsSolid.ownedFirst ?? false,
    );
  },
  applyPickerViewSolid = function applyPickerViewSolid(
    noteListSolid: readonly DomainTypes.Note[],
    optionsSolid: ApplyPickerViewOptions = {},
  ): readonly DomainTypes.Note[] {
    const filteredSolid = filterNotesByConditionsSolid(
      noteListSolid,
      optionsSolid.conditions ?? [],
      {
        columns: pickerColumnsSolid,
        searchColumns: pickerColumnsSolid,
      },
    );

    return sortPickerNotesSolid(filteredSolid, optionsSolid);
  },
  showcasePickerViewModuleSolid = {
    applyPickerView: applyPickerViewSolid,
    defaultPickerSortKey: defaultPickerSortKeySolid,
    pickerColumns: pickerColumnsSolid,
  };

interface PickerSortOptions {
  readonly ownedFirst?: boolean;
  readonly sortDirection?: DomainTypes.SortDirection;
  readonly sortKey?: string;
}

interface ApplyPickerViewOptions extends PickerSortOptions {
  readonly conditions?: readonly DomainTypes.FilterCondition[];
}

interface PickerColumnOverrides {
  readonly matchMode?: DomainTypes.TableColumn["matchMode"];
  readonly sortValue?: (noteSolid: DomainTypes.Note) => number | undefined;
}

export default showcasePickerViewModuleSolid;
