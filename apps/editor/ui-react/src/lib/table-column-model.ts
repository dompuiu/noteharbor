// Derived metadata for the Table screen's column model: lookups, visible and
// Filterable sets, sortable keys, and the identity column keys.

import type DomainTypes from "../types/domain";
import tableColumnCatalogModule from "./table-column-catalog";

const { tableColumns } = tableColumnCatalogModule,
  byKey = new Map<string, DomainTypes.TableColumn>(
    tableColumns.map((column) => [column.key, column]),
  ),
  getTableColumn = function getTableColumn(
    key: string,
  ): DomainTypes.TableColumn | undefined {
    return byKey.get(key) ?? undefined;
  },
  dataColumns = tableColumns.filter((column) => column.kind === "data"),
  // The columns the collector may hide, in table order. Everything else
  // (selection, thumbnail, catalog number, actions, reorder) is permanent.
  hideableColumns = tableColumns.filter((column) => column.hideable),
  hideableColumnKeys = hideableColumns.map((column) => column.key),
  // Hiding is only a choice for field columns; at least one of these must stay
  // Visible so the table is never reduced to identity columns alone.
  hideableDataColumns = hideableColumns.filter(
    (column) => column.kind === "data",
  ),
  // The All-fields chip searches every visible data column, including tag names.
  // Terms are ANDed; each term is ORed across the columns, so `22a PMG` reads as
  // "both words appear somewhere in the row".
  searchColumnKeys = dataColumns.map((column) => column.key),
  // Permanent columns always render; a hideable column renders only while the
  // Collector's per-collection choice includes it.
  columnsVisibleIn = function columnsVisibleIn(
    columns: readonly DomainTypes.TableColumn[],
    visibleColumnKeys: readonly string[],
  ): readonly DomainTypes.TableColumn[] {
    return columns.filter(
      (column) => !column.hideable || visibleColumnKeys.includes(column.key),
    );
  },
  // The All-fields search sees only the columns the collector has not hidden,
  // So a hidden column can never keep hiding rows.
  searchColumnsFor = function searchColumnsFor(
    visibleColumnKeys: readonly string[],
  ): readonly DomainTypes.TableColumn[] {
    return columnsVisibleIn(dataColumns, visibleColumnKeys);
  },
  findColumn = function findColumn(
    isPredicate: (column: DomainTypes.TableColumn) => boolean,
    missing: string,
  ): DomainTypes.TableColumn {
    const column = tableColumns.find((entry) => isPredicate(entry));

    if (!column) {
      throw new Error(missing);
    }

    return column;
  },
  displayOrderColumn = findColumn(
    (column) => column.kind === "order",
    "The Table model has no display-order column.",
  ),
  // Display order is the table's default sort and still sorts under the `id`
  // Key, exactly as it did before the column model.
  defaultSortKey = displayOrderColumn.key,
  tagsColumn = findColumn(
    (column) => column.isTags,
    "The Table model has no tags column.",
  ),
  tagsColumnKey = tagsColumn.key,
  filterColumns = tableColumns.filter((column) => column.filterable),
  filterColumnKeys = filterColumns.map((column) => column.key),
  slideshowFilterColumns = tableColumns.filter(
    (column) => column.slideshowFilter,
  ),
  slideshowFilterKeys = slideshowFilterColumns.map((column) => column.key),
  sortableColumns = tableColumns.filter((column) => column.sortable),
  sortableColumnKeys = sortableColumns.map((column) => column.key),
  validSortKeys: ReadonlySet<string> = new Set(sortableColumnKeys),
  tableColumnModelModule = {
    columnsVisibleIn,
    dataColumns,
    defaultSortKey,
    filterColumnKeys,
    getTableColumn,
    hideableColumnKeys,
    hideableColumns,
    hideableDataColumns,
    searchColumnKeys,
    searchColumnsFor,
    slideshowFilterKeys,
    sortableColumnKeys,
    tagsColumnKey,
    validSortKeys,
  };

export default tableColumnModelModule;
