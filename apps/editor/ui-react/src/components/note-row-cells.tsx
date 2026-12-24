import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import NoteRowActionsCell from "./note-row-actions-cell";
import NoteRowDataCell from "./note-row-data-cell";
import NoteRowThumbnailCell from "./note-row-thumbnail-cell";
import type TableViewTypes from "../types/table-view";
import noteRowReorderCellsModule from "./note-row-reorder-cells";

interface NoteRowCellProperties {
  readonly canMove: boolean;
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
  readonly canReorder: boolean;
  readonly column: DomainTypes.TableColumn;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly isSelected: boolean;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly noteLabel: string;
  readonly reorderRail: boolean;
  readonly rowMarks: Readonly<Record<string, readonly string[]>>;
}

type NoteRowCellComponent = (
  properties: NoteRowCellProperties,
) => JSX.Element | undefined;

const { NoteOrderCell, NoteReorderCell, NoteSelectionCell } =
    noteRowReorderCellsModule,
  cellComponents: Readonly<
    Record<DomainTypes.TableColumn["kind"], NoteRowCellComponent>
  > = {
    actions: NoteRowActionsCell,
    data: NoteRowDataCell,
    order: NoteOrderCell,
    reorder: NoteReorderCell,
    selection: NoteSelectionCell,
    thumbnail: NoteRowThumbnailCell,
  },
  NoteRowCell = function NoteRowCell(
    properties: NoteRowCellProperties,
  ): JSX.Element | undefined {
    const CellComponent = cellComponents[properties.column.kind];
    return <CellComponent {...properties} />;
  };

export default NoteRowCell;
