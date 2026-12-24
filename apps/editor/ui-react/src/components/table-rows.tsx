import { type JSX, useMemo } from "react";
import type DomainTypes from "../types/domain";
import NoteRow from "./note-row";
import type TableViewTypes from "../types/table-view";
import tableRowsDragModule from "./table-rows-drag";
import useTableRowsDrag from "./use-table-rows-drag";

interface TableRowsProperties {
  readonly activeNoteId: number | undefined;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly emptyContent: LockedReactNode;
  readonly findCurrentNoteId: number | undefined;
  readonly findMarksByNoteId: {
    readonly get: (
      noteId: number,
    ) => Record<string, readonly string[]> | undefined;
  };
  readonly handlers: TableViewTypes.RowHandlers;
  readonly notes: readonly DomainTypes.Note[];
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly reorderRail: boolean;
  readonly rowElementFor: (
    noteId: number,
  ) => LockedHTMLTableRowElement | undefined;
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  readonly selectedIdSet: { readonly has: (noteId: number) => boolean };
  readonly showGutter: boolean;
  readonly topSpacerHeight: number;
  readonly bottomSpacerHeight: number;
  readonly totalColumnCount: number;
  readonly virtualRows: readonly { readonly index: number }[];
}

interface TableRowBaseProperties {
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly reorderRail: boolean;
  readonly showGutter: boolean;
  readonly totalColumnCount: number;
}

interface TableRowMoveProperties {
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
  readonly dropPlacement: TableViewTypes.DropPlacement | undefined;
  readonly findMarks: Readonly<Record<string, readonly string[]>> | undefined;
}

interface TableRowViewProperties {
  readonly index: number;
  readonly isActive: boolean;
  readonly isDragging: boolean;
  readonly isFindCurrent: boolean;
  readonly isSelected: boolean;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
}

interface TableRowEntry {
  readonly index: number;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
}

interface TableRowRenderContext {
  readonly drag: TableViewTypes.DragState;
  readonly properties: TableRowsProperties;
  readonly rowHandlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
}

type TableRowsDragResult = ReturnType<typeof useTableRowsDrag>;

// The note rows, together with the drag-and-drop feedback that only ever
// Concerns a row or two.
//
// Reorder feedback is row state: lifting a note and moving it over another row
// Repaints those rows, not the table body. Keeping it here, below the header,
// The column widths and the virtualizer, is what stops a drag from rebuilding
// The whole table on every dragover. This component is the only writer of that
// State; the ref the screen hands down is a synchronous mirror of it, because
// The shell's edge auto-scroll has to know a drag is running without the table
// Re-rendering. The shell listener stays on the shell: it is the only place
// That sees a drag over the sticky header, which is exactly where a drag pauses
// To scroll up.
const { dropPlacementFor } = tableRowsDragModule,
  useCombinedRowHandlers = function useCombinedRowHandlers(
    handlers: TableViewTypes.RowHandlers,
    dragRowHandlers: TableViewTypes.DragRowHandlers,
  ): TableViewTypes.RowHandlers & TableViewTypes.DragRowHandlers {
    return useMemo(() => {
      const returnValue: TableViewTypes.RowHandlers &
        TableViewTypes.DragRowHandlers = { ...handlers, ...dragRowHandlers };
      return returnValue;
    }, [handlers, dragRowHandlers]);
  },
  renderSpacerRow = function renderSpacerRow(
    properties: TableRowsProperties,
    height: number,
  ): JSX.Element | undefined {
    if (!height) {
      return undefined;
    }
    return (
      <tr aria-hidden="true" className="table-spacer-row">
        <td colSpan={properties.totalColumnCount} style={{ height }} />
      </tr>
    );
  },
  buildRowBaseProperties = function buildRowBaseProperties(
    properties: TableRowsProperties,
    rowHandlers: TableViewTypes.RowHandlers & TableViewTypes.DragRowHandlers,
  ): TableRowBaseProperties {
    return {
      canMove: properties.canMove,
      canReorder: properties.canReorder,
      columns: properties.columns,
      handlers: rowHandlers,
      reorderRail: properties.reorderRail,
      showGutter: properties.showGutter,
      totalColumnCount: properties.totalColumnCount,
    };
  },
  buildRowMoveProperties = function buildRowMoveProperties(
    properties: TableRowsProperties,
    drag: TableViewTypes.DragState,
    row: TableRowEntry,
  ): TableRowMoveProperties {
    return {
      canMoveDown: row.index < properties.notes.length - 1,
      canMoveUp: row.index > 0,
      dropPlacement: dropPlacementFor(drag.dropTarget, row.note.id),
      findMarks: properties.findMarksByNoteId.get(row.note.id) ?? undefined,
    };
  },
  buildRowViewProperties = function buildRowViewProperties(
    properties: TableRowsProperties,
    drag: TableViewTypes.DragState,
    row: TableRowEntry,
  ): TableRowViewProperties {
    return {
      index: row.index,
      isActive: properties.activeNoteId === row.note.id,
      isDragging: drag.draggedNoteId === row.note.id,
      isFindCurrent: properties.findCurrentNoteId === row.note.id,
      isSelected: properties.selectedIdSet.has(row.note.id),
      model: row.model,
      note: row.note,
    };
  },
  resolveTableRow = function resolveTableRow(
    properties: TableRowsProperties,
    index: number,
  ): TableRowEntry {
    const note = properties.notes[index],
      model = properties.rowModelsByNoteId.get(note.id);
    if (!model) {
      throw new Error(`Missing row model for note ${note.id}`);
    }
    return { index, model, note };
  },
  buildTableRowRenderContext = function buildTableRowRenderContext(
    properties: TableRowsProperties,
    dragResult: TableRowsDragResult,
    rowHandlers: TableViewTypes.RowHandlers & TableViewTypes.DragRowHandlers,
  ): TableRowRenderContext {
    return { drag: dragResult.drag, properties, rowHandlers };
  },
  renderTableRow = function renderTableRow(
    context: TableRowRenderContext,
    virtualRow: { readonly index: number },
  ): JSX.Element {
    const row = resolveTableRow(context.properties, virtualRow.index);
    return (
      <NoteRow
        {...buildRowBaseProperties(context.properties, context.rowHandlers)}
        {...buildRowMoveProperties(context.properties, context.drag, row)}
        {...buildRowViewProperties(context.properties, context.drag, row)}
        key={row.note.id}
      />
    );
  },
  TableRows = function TableRows(properties: TableRowsProperties): JSX.Element {
    const dragResult = useTableRowsDrag(properties),
      rowHandlers = useCombinedRowHandlers(
        properties.handlers,
        dragResult.dragHandlers.row,
      ),
      context = buildTableRowRenderContext(properties, dragResult, rowHandlers);
    return (
      <tbody {...dragResult.dragHandlers.body}>
        {renderSpacerRow(properties, properties.topSpacerHeight)}
        {properties.emptyContent}
        {properties.virtualRows.map((virtualRow) =>
          renderTableRow(context, virtualRow),
        )}
        {renderSpacerRow(properties, properties.bottomSpacerHeight)}
      </tbody>
    );
  };

export default TableRows;
