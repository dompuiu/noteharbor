import type DomainTypes from "../types/domain";
import tableColumnsModule from "./table-columns";
import tablePreferencesModule from "./table-preferences";
import tableViewStateModule from "./table-view-state";

const { getTableColumn, validSortKeys } = tableColumnsModule,
  { ALL_NOTES_TABLE_STATE_KEY } = tablePreferencesModule,
  {
    defaultVisibleColumnKeys,
    lastVisibleDataColumnKey: lastVisibleDataColumnKeyOf,
    normalizeVisibleColumnKeys,
    readStoredTableState,
    writeDesktopTableState,
    writeStoredTableState,
  } = tableViewStateModule,
  DEFAULT_SORT_KEY = "collection",
  collectionColumn: DomainTypes.TableColumn = {
    align: "left",
    filterable: false,
    hideable: false,
    isTags: false,
    key: "collection",
    kind: "data",
    label: "Collection",
    matchMode: undefined,
    multiple: false,
    normalize: undefined,
    slideshowFilter: false,
    sortable: true,
    sticky: true,
    width: 200,
  },
  fromNoteColumn = function fromNoteColumn(
    key: string,
    overrides: Readonly<Partial<DomainTypes.TableColumn>> = {},
  ): DomainTypes.TableColumn {
    const base = getTableColumn(key);
    if (!base) {
      throw new Error(`Unknown table column: ${key}`);
    }
    return { ...base, sticky: false, ...overrides };
  },
  allNotesColumns: readonly DomainTypes.TableColumn[] = [
    collectionColumn,
    fromNoteColumn("thumbnail", { align: "center" }),
    fromNoteColumn("catalog_number"),
    fromNoteColumn("denomination"),
    fromNoteColumn("issue_date"),
    fromNoteColumn("grading_company"),
    fromNoteColumn("grade", { align: "center" }),
    fromNoteColumn("serial"),
    fromNoteColumn("tags"),
    fromNoteColumn("actions"),
  ],
  hideableAllNotesColumns = allNotesColumns.filter((column) => column.hideable),
  hideableAllNotesColumnKeys = hideableAllNotesColumns.map(
    (column) => column.key,
  ),
  normalizeSortKey = function normalizeSortKey(
    value: unknown,
    visibleColumnKeys: readonly string[],
  ): string | undefined {
    if (value === DEFAULT_SORT_KEY) {
      return DEFAULT_SORT_KEY;
    }
    if (typeof value !== "string" || !validSortKeys.has(value)) {
      return undefined;
    }
    const column = allNotesColumns.find((entry) => entry.key === value);
    if (column?.sortable !== true) {
      return undefined;
    }
    if (column.hideable && !visibleColumnKeys.includes(value)) {
      return undefined;
    }
    return value;
  },
  normalizeSortDirection = function normalizeSortDirection(
    value: unknown,
  ): DomainTypes.SortDirection {
    if (value === "desc") {
      return "desc";
    }
    return "asc";
  },
  defaultTableState =
    function defaultTableState(): DomainTypes.VisibleTableState {
      return {
        sortDirection: "asc",
        sortKey: undefined,
        visibleColumnKeys: defaultVisibleColumnKeys(allNotesColumns),
      };
    },
  storedAllNotesTableState = function storedAllNotesTableState(
    stored: Readonly<DomainTypes.StoredTableState>,
  ): DomainTypes.VisibleTableState {
    const visibleColumnKeys = normalizeVisibleColumnKeys(
        allNotesColumns,
        stored.visibleColumnKeys,
      ),
      sortDirection = normalizeSortDirection(stored.sortDirection);
    return {
      sortDirection,
      sortKey: normalizeSortKey(stored.sortKey, visibleColumnKeys),
      visibleColumnKeys,
    };
  },
  loadAllNotesTableState =
    function loadAllNotesTableState(): DomainTypes.VisibleTableState {
      const stored = readStoredTableState(ALL_NOTES_TABLE_STATE_KEY);
      if (!stored) {
        return defaultTableState();
      }
      return storedAllNotesTableState(stored);
    },
  saveAllNotesTableState = function saveAllNotesTableState(
    state: DomainTypes.VisibleTableState,
  ): void {
    const visibleColumnKeys = normalizeVisibleColumnKeys(
        allNotesColumns,
        state.visibleColumnKeys,
      ),
      record = {
        sortDirection: normalizeSortDirection(state.sortDirection),
        sortKey: normalizeSortKey(state.sortKey, visibleColumnKeys),
        visibleColumnKeys,
      };
    writeStoredTableState(ALL_NOTES_TABLE_STATE_KEY, record);
    writeDesktopTableState("allNotes", record);
  },
  allNotesColumnsModule = {
    allNotesColumns,
    allNotesDefaultSortKey: DEFAULT_SORT_KEY,
    allNotesTableStateStorageKey: ALL_NOTES_TABLE_STATE_KEY,
    defaultTableState,
    defaultVisibleKeys: function defaultVisibleKeys(): readonly string[] {
      return defaultVisibleColumnKeys(allNotesColumns);
    },
    hideableAllNotesColumnKeys,
    hideableAllNotesColumns,
    lastVisibleDataColumnKey: function lastVisibleDataColumnKey(
      visibleColumnKeys: readonly string[],
    ): string | undefined {
      return lastVisibleDataColumnKeyOf(allNotesColumns, visibleColumnKeys);
    },
    loadAllNotesTableState,
    normalizeSortKey,
    saveAllNotesTableState,
  };

export default allNotesColumnsModule;
