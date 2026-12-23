// Column width and sticky-offset layout for the Table screen's column model.

import type DomainTypes from "../types/domain";
import tableColumnCatalogModule from "./table-column-catalog";

const { tableColumns } = tableColumnCatalogModule,
  // Computes the rendered width of every visible column for a table of
  // `tableWidth` px. Control columns keep their declared width exactly; the data
  // Columns share the leftover in proportion to their declared width, so they
  // Flex with the viewport while the identity columns stay put. `reservedWidth`
  // Covers cells outside the model, such as the scrollbar gutter.
  flexibleColumnWidth = function flexibleColumnWidth({
    column,
    columnCount,
    index,
    remaining,
    totalAvailable,
    weightTotal,
  }: {
    readonly column: Readonly<Pick<DomainTypes.TableColumn, "width">>;
    readonly columnCount: number;
    readonly index: number;
    readonly remaining: number;
    readonly totalAvailable: number;
    readonly weightTotal: number;
  }): number {
    if (index === columnCount - 1) {
      return remaining;
    }

    if (weightTotal > 0) {
      return (totalAvailable * (column.width ?? 0)) / weightTotal;
    }

    return totalAvailable / columnCount;
  },
  assignFixedColumnWidths = function assignFixedColumnWidths(
    widths: Readonly<Record<string, number>>,
    columns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "kind" | "width">
    >[],
  ): void {
    for (const column of columns) {
      if (column.kind !== "data") {
        Reflect.set(widths, column.key, column.width ?? 0);
      }
    }
  },
  assignFlexibleColumnWidths = function assignFlexibleColumnWidths(
    widths: Readonly<Record<string, number>>,
    columns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "width">
    >[],
    layout: { readonly available: number; readonly weightTotal: number },
  ): void {
    // Give the last flexible column whatever rounding is left, so the columns
    // Always add up to the table width and the browser has no leftover to
    // Spread across — and thereby stretch — the fixed columns.
    let remaining = layout.available;

    for (const [index, column] of columns.entries()) {
      const width = flexibleColumnWidth({
        column,
        columnCount: columns.length,
        index,
        remaining,
        totalAvailable: layout.available,
        weightTotal: layout.weightTotal,
      });

      Reflect.set(widths, column.key, Math.max(0, width));
      remaining -= width;
    }
  },
  tableColumnWidths = function tableColumnWidths(
    visibleColumns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "kind" | "width">
    >[],
    tableWidth: number,
    reservedWidth = 0,
  ): Record<string, number> {
    const widths: Record<string, number> = {},
      fixedTotal = visibleColumns
        .filter((column) => column.kind !== "data")
        .reduce((sum, column) => sum + (column.width ?? 0), 0),
      available = Math.max(0, tableWidth - reservedWidth - fixedTotal),
      flexibleColumns = visibleColumns.filter(
        (column) => column.kind === "data",
      ),
      weightTotal = flexibleColumns.reduce(
        (sum, column) => sum + (column.width ?? 0),
        0,
      );

    assignFixedColumnWidths(widths, visibleColumns);
    assignFlexibleColumnWidths(widths, flexibleColumns, {
      available,
      weightTotal,
    });

    return widths;
  },
  // Pinned columns stay put while the table pans, so each needs the sum of the
  // Declared widths of the pinned columns that come before it. Only *visible*
  // Pinned columns count: a hidden column must leave no gap in the pinned block.
  // A pinned data column flexes, so the caller may pass the rendered widths
  // Instead of the model's preferred widths.
  stickyOffsets = function stickyOffsets(
    visibleColumns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "sticky" | "width">
    >[] = tableColumns,
    widths?: Readonly<Record<string, number>>,
  ): Record<string, number> {
    const offsets: Record<string, number> = {},
      stickyColumns = visibleColumns.filter((entry) => entry.sticky);
    let left = 0;

    for (const column of stickyColumns) {
      offsets[column.key] = left;
      left += widths?.[column.key] ?? column.width ?? 0;
    }

    return offsets;
  },
  // The right-most pinned column carries the pan shadow. It is derived from the
  // Visible set rather than document order so a hidden column moves the marker
  // With the block.
  lastStickyKey = function lastStickyKey(
    visibleColumns: readonly Readonly<
      Pick<DomainTypes.TableColumn, "key" | "sticky">
    >[] = tableColumns,
  ): string | undefined {
    for (let index = visibleColumns.length - 1; index >= 0; index -= 1) {
      if (visibleColumns[index].sticky) {
        return visibleColumns[index].key;
      }
    }

    return undefined;
  },
  // Pinned-end columns stay put against the card's right edge while the data
  // Columns pan underneath them. Each needs the sum of the declared widths of
  // The end-pinned columns *after* it, so the block stacks from the right.
  stickyRightOffsets = function stickyRightOffsets(
    visibleColumns: readonly (Readonly<
      Pick<DomainTypes.TableColumn, "key" | "width">
    > & { readonly pin?: DomainTypes.TableColumn["pin"] })[] = tableColumns,
    widths?: Readonly<Record<string, number>>,
  ): Record<string, number> {
    const offsets: Record<string, number> = {},
      endColumns = visibleColumns.filter((column) => column.pin === "end");
    let right = 0;

    for (let index = endColumns.length - 1; index >= 0; index -= 1) {
      const column = endColumns[index];
      offsets[column.key] = right;
      right += widths?.[column.key] ?? column.width ?? 0;
    }

    return offsets;
  },
  // The left-most end-pinned column carries the mirrored pan shadow: it is the
  // Edge the panned data slides under. With one pinned-end column this is that
  // Column; the helper keeps the rule honest if the model ever pins two.
  firstPinnedEndKey = function firstPinnedEndKey(
    visibleColumns: readonly (Readonly<Pick<DomainTypes.TableColumn, "key">> & {
      readonly pin?: DomainTypes.TableColumn["pin"];
    })[] = tableColumns,
  ): string | undefined {
    for (const column of visibleColumns) {
      if (column.pin === "end") {
        return column.key;
      }
    }

    return undefined;
  },
  tableColumnLayoutModule = {
    firstPinnedEndKey,
    lastStickyKey,
    stickyOffsets,
    stickyRightOffsets,
    tableColumnWidths,
  };

export default tableColumnLayoutModule;
