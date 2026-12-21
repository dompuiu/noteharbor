import type DomainTypes from "../types/domain";
import tableColumnsModule from "./table-columns";
import tableViewStateModule from "./table-view-state";

// The All notes screen's read-only column model. It borrows every note
// Column's label, kind, alignment, sorting, filtering and width metadata from
// The shared Table model, then overrides only this screen's geometry: a sticky
// Collection column and no pinned identity block. Editing columns (reorder,
// Selection, actions) do not exist here.
const {
    defaultVisibleColumnKeysFor,
    lastVisibleDataColumnKeyIn,
    normalizeVisibleColumnKeysFor,
    readDesktopTableStates,
    readStoredTableState,
    writeDesktopTableState,
    writeStoredTableState,
  } = tableViewStateModule,
  { getTableColumn, validSortKeys } = tableColumnsModule,
  noteColumn = (
    key: string,
    overrides: Partial<DomainTypes.TableColumn> = {},
  ): DomainTypes.TableColumn => {
    const base = getTableColumn(key);

    if (!base) {
      throw new Error(`Unknown table column: ${key}`);
    }

    return {
      ...base,
      sticky: false,
      ...overrides,
    };
  },
  allNotesColumns: DomainTypes.TableColumn[] = [
    {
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
    noteColumn("thumbnail", { align: "center" }),
    noteColumn("catalog_number"),
    noteColumn("denomination"),
    noteColumn("issue_date"),
    noteColumn("grading_company"),
    noteColumn("grade", { align: "center" }),
    noteColumn("serial"),
    noteColumn("tags"),
  ],
  hideableAllNotesColumns = allNotesColumns.filter((column) => column.hideable),
  hideableAllNotesColumnKeys = hideableAllNotesColumns.map(
    (column) => column.key,
  ),
  allNotesDefaultSortKey = "collection",
  allNotesTableStateStorageKey = "noteharbor.allNotesTableState",
  desktopAllNotesTableStateKey = "allNotes",
  defaultAllNotesVisibleColumnKeys =
    function defaultAllNotesVisibleColumnKeys(): string[] {
      return defaultVisibleColumnKeysFor(allNotesColumns);
    },
  normalizeVisibleColumnKeys = function normalizeVisibleColumnKeys(
    value: unknown,
  ): string[] {
    return normalizeVisibleColumnKeysFor(allNotesColumns, value);
  },
  defaultAllNotesTableState =
    function defaultAllNotesTableState(): DomainTypes.VisibleTableState {
      return {
        sortDirection: "asc",
        sortKey: undefined,
        visibleColumnKeys: defaultAllNotesVisibleColumnKeys(),
      };
    },
  normalizeAllNotesSortKey = function normalizeAllNotesSortKey(
    value: unknown,
    visibleColumnKeys: readonly string[],
  ): string | undefined {
    if (value === allNotesDefaultSortKey) {
      return value;
    }

    if (typeof value !== "string" || !validSortKeys.has(value)) {
      return undefined;
    }

    const column = allNotesColumns.find((entry) => entry.key === value);

    // A fixed column is always on screen; a hideable one must still be visible
    // For its header to carry the sort.
    if (
      !column?.sortable ||
      (column.hideable && !visibleColumnKeys.includes(value))
    ) {
      return undefined;
    }

    return value;
  },
  // Columns and sort are the All notes screen's own structure. The collection
  // Scope, filter chips and find query stay view state; collection scope and
  // Filters live in the URL, and the sort is remembered here until a URL names
  // Its own (a bookmark or slideshow link).
  loadAllNotesTableState =
    function loadAllNotesTableState(): DomainTypes.VisibleTableState {
      const parsedValue = readStoredTableState(allNotesTableStateStorageKey);

      if (!parsedValue) {
        return defaultAllNotesTableState();
      }

      {
        const visibleColumnKeys = normalizeVisibleColumnKeys(
          parsedValue.visibleColumnKeys,
        );

        let sortDirectionValue: DomainTypes.SortDirection;
        if (parsedValue.sortDirection === "desc") {
          sortDirectionValue = "desc";
        } else {
          sortDirectionValue = "asc";
        }
        return {
          sortDirection: sortDirectionValue,
          sortKey: normalizeAllNotesSortKey(
            parsedValue.sortKey,
            visibleColumnKeys,
          ),
          visibleColumnKeys,
        };
      }
    },
  saveAllNotesTableState = function saveAllNotesTableState(
    tableState: DomainTypes.VisibleTableState,
  ): void {
    let sortDirectionValue: DomainTypes.SortDirection;

    if (tableState.sortDirection === "desc") {
      sortDirectionValue = "desc";
    } else {
      sortDirectionValue = "asc";
    }
    const storedState = {
      sortDirection: sortDirectionValue,
      sortKey: tableState.sortKey,
      visibleColumnKeys: normalizeVisibleColumnKeys(
        tableState.visibleColumnKeys,
      ),
    };

    writeStoredTableState(allNotesTableStateStorageKey, storedState);
    writeDesktopTableState(desktopAllNotesTableStateKey, storedState);
  },
  // Runs once before the app mounts, like the per-collection hydrater: the
  // Desktop shell's origin changes every launch, so its file-backed copy fills
  // `localStorage` first. A key already present wins.
  hydrateDesktopAllNotesTableState =
    async function hydrateDesktopAllNotesTableState(): Promise<void> {
      if (typeof window === "undefined") {
        return;
      }

      const storedStates = await readDesktopTableStates(),
        tableState = storedStates?.[desktopAllNotesTableStateKey];

      if (
        !tableState ||
        typeof tableState !== "object" ||
        Array.isArray(tableState) ||
        localStorage.getItem(allNotesTableStateStorageKey) != undefined
      ) {
        return;
      }

      localStorage.setItem(
        allNotesTableStateStorageKey,
        JSON.stringify(tableState),
      );
    },
  // The one field column that must stay visible: once it is alone, its checkbox
  // Is disabled so the table cannot be reduced to identity columns only.
  lastVisibleAllNotesDataColumnKey = function lastVisibleAllNotesDataColumnKey(
    visibleColumnKeys: readonly string[],
  ): string | undefined {
    return lastVisibleDataColumnKeyIn(allNotesColumns, visibleColumnKeys);
  },
  allNotesColumnsModule = {
    allNotesColumns,
    allNotesDefaultSortKey,
    allNotesTableStateStorageKey,
    defaultAllNotesTableState,
    defaultAllNotesVisibleColumnKeys,
    hideableAllNotesColumnKeys,
    hideableAllNotesColumns,
    hydrateDesktopAllNotesTableState,
    lastVisibleAllNotesDataColumnKey,
    loadAllNotesTableState,
    saveAllNotesTableState,
  };

export default allNotesColumnsModule;
