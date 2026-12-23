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

const TableHeader = function TableHeader({
    columns,
    headerContext,
    showGutter,
    tableCellAttributes,
  }: TableHeaderProperties): JSX.Element {
    return (
      <thead>
        <tr>
          {columns.map((column) => {
            const returnValue =
              tableSurfaceHeaderCellsModule.renderColumnHeaderCell(
                column,
                tableCellAttributes,
                headerContext,
              );
            return returnValue;
          })}
          {showGutter && (
            <th aria-hidden="true" className="table-gutter-cell" scope="col" />
          )}
        </tr>
      </thead>
    );
  },
  TableColumnGroup = function TableColumnGroup({
    columnWidths,
    columns,
    gutterWidth,
    showGutter,
  }: {
    readonly columnWidths: Readonly<Record<string, number>>;
    readonly columns: readonly DomainTypes.TableColumn[];
    readonly gutterWidth: number;
    readonly showGutter: boolean;
  }): JSX.Element {
    return (
      <colgroup>
        {columns.map((column) => {
          const returnValue = (
            <col
              key={column.key}
              style={{
                width: `${columnWidths[column.key] ?? 0}px`,
              }}
            />
          );
          return returnValue;
        })}
        {showGutter && <col style={{ width: `${gutterWidth}px` }} />}
      </colgroup>
    );
  },
  tableSurfaceHeaderModule = {
    TableColumnGroup,
    TableHeader,
  };

export default tableSurfaceHeaderModule;
