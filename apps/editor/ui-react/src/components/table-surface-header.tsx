import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type TableViewTypes from "../types/table-view";
import tableSurfaceHeaderCellsModule from "./table-surface-header-cells";

type TableCellAttributes = (
  column: DomainTypes.TableColumn,
) => TableViewTypes.StickyCellAttributes;

interface TableHeaderProperties {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly headerContext: ReturnType<
    typeof tableSurfaceHeaderCellsModule.createTableHeaderContext
  >;
  readonly showGutter: boolean;
  readonly tableCellAttributes: TableCellAttributes;
}

interface TableColumnGroupProperties {
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly gutterWidth: number;
  readonly showGutter: boolean;
}

const renderHeaderCell = function renderHeaderCell(
    column: DomainTypes.TableColumn,
    properties: TableHeaderProperties,
  ): JSX.Element {
    return tableSurfaceHeaderCellsModule.renderColumnHeaderCell(
      column,
      properties.tableCellAttributes,
      properties.headerContext,
    );
  },
  renderGutterHeaderCell = function renderGutterHeaderCell(): JSX.Element {
    return <th aria-hidden="true" className="table-gutter-cell" scope="col" />;
  },
  TableHeader = function TableHeader(
    properties: TableHeaderProperties,
  ): JSX.Element {
    return (
      <thead>
        <tr>
          {properties.columns.map((column) =>
            renderHeaderCell(column, properties),
          )}
          {properties.showGutter && renderGutterHeaderCell()}
        </tr>
      </thead>
    );
  },
  renderColumnWidth = function renderColumnWidth(
    column: DomainTypes.TableColumn,
    columnWidths: Readonly<Record<string, number>>,
  ): JSX.Element {
    return (
      <col
        key={column.key}
        style={{ width: `${columnWidths[column.key] ?? 0}px` }}
      />
    );
  },
  renderGutterColumnWidth = function renderGutterColumnWidth(
    gutterWidth: number,
  ): JSX.Element {
    return <col style={{ width: `${gutterWidth}px` }} />;
  },
  TableColumnGroup = function TableColumnGroup(
    properties: TableColumnGroupProperties,
  ): JSX.Element {
    return (
      <colgroup>
        {properties.columns.map((column) =>
          renderColumnWidth(column, properties.columnWidths),
        )}
        {properties.showGutter &&
          renderGutterColumnWidth(properties.gutterWidth)}
      </colgroup>
    );
  },
  tableSurfaceHeaderModule = {
    TableColumnGroup,
    TableHeader,
  };

export default tableSurfaceHeaderModule;
