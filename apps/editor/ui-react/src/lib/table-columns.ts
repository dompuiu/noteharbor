// The Table screen's column model. Every column the table renders — including
// The non-data ones — is described once here, so filtering, sorting, slideshow
// Context, rendering and (later) sizing/pinning all read the same list instead
// Of keeping parallel key lists.
//
// The model is applied at HEAD: the table renders from this list, and
// Filtering, sorting, alignment, sizing, sticky pinning and the column picker
// All read the metadata below instead of keeping parallel key lists.
//
// `width` is exact for the non-data control columns (drag handle, selection,
// Display order, thumbnail, row actions). For a data column it is the flex
// Weight: tableColumnWidths() shares the viewport leftover between the data
// Columns in those proportions, so only the control columns are fixed.

import tableColumnCatalogModule from "./table-column-catalog";
import tableColumnLayoutModule from "./table-column-layout";
import tableColumnModelModule from "./table-column-model";
import tableColumnSearchModule from "./table-column-search";
import tableColumnValuesModule from "./table-column-values";

const { tableColumns } = tableColumnCatalogModule,
  {
    firstPinnedEndKey,
    lastStickyKey,
    stickyOffsets,
    stickyRightOffsets,
    tableColumnWidths,
  } = tableColumnLayoutModule,
  {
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
  } = tableColumnModelModule,
  {
    columnSearchMatches,
    compileSearchQuery,
    doesMatchCompiledSearchQuery,
    matchesSearchQuery,
    noteField,
  } = tableColumnSearchModule,
  {
    gradeTier,
    normalizeDenominationFilterValue,
    parseDenominationValue,
    parseGradeValue,
    parseNoteDate,
  } = tableColumnValuesModule,
  tableColumnsModule = {
    columnSearchMatches,
    columnsVisibleIn,
    compileSearchQuery,
    dataColumns,
    defaultSortKey,
    doesMatchCompiledSearchQuery,
    filterColumnKeys,
    firstPinnedEndKey,
    getTableColumn,
    gradeTier,
    hideableColumnKeys,
    hideableColumns,
    hideableDataColumns,
    lastStickyKey,
    matchesSearchQuery,
    normalizeDenominationFilterValue,
    noteField,
    parseDenominationValue,
    parseGradeValue,
    parseNoteDate,
    searchColumnKeys,
    searchColumnsFor,
    slideshowFilterKeys,
    sortableColumnKeys,
    stickyOffsets,
    stickyRightOffsets,
    tableColumnWidths,
    tableColumns,
    tagsColumnKey,
    validSortKeys,
  };

export default tableColumnsModule;
