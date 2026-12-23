import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import NoteRowActionsCell from "./note-row-actions-cell";
import NoteRowDataCell from "./note-row-data-cell";
import NoteRowThumbnailCell from "./note-row-thumbnail-cell";
import type TableViewTypes from "../types/table-view";
import noteRowHelpersModule from "./note-row-helpers";

interface NoteReorderCellProperties {
  readonly canReorder: boolean;
  readonly column: DomainTypes.TableColumn;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly noteLabel: string;
  readonly reorderRail: boolean;
}

interface NoteSelectionCellProperties {
  readonly column: DomainTypes.TableColumn;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly isSelected: boolean;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly noteLabel: string;
}

interface NoteOrderCellProperties {
  readonly column: DomainTypes.TableColumn;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
}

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

const {
    DragHandleDots,
    resolveCellAttributes,
    resolveOrderTitle,
    toDragHandler,
  } = noteRowHelpersModule,
  NoteReorderCell = function NoteReorderCell({
    canReorder,
    column,
    handlers,
    model,
    note,
    noteLabel,
    reorderRail,
  }: NoteReorderCellProperties): JSX.Element {
    const { onDragEnd, onDragStart } = handlers,
      cell = resolveCellAttributes(model, column);

    return (
      <td
        className={cell.elementClass}
        style={cell.style}
        onClick={(event: LockedReactMouseEvent<LockedHTMLTableCellElement>) => {
          event.stopPropagation();
        }}
      >
        {reorderRail && (
          <button
            aria-label={`Reorder ${noteLabel}`}
            className="drag-handle"
            draggable={canReorder}
            tabIndex={-1}
            title="Drag to reorder · Alt+Up/Down to move"
            onClick={(
              event: LockedReactMouseEvent<LockedHTMLButtonElement>,
            ) => {
              event.stopPropagation();
            }}
            onDragEnd={() => {
              onDragEnd();
            }}
            onDragStart={toDragHandler(
              (event: LockedReactDragEvent<LockedHTMLButtonElement>) => {
                onDragStart(note, event);
              },
            )}
            type="button"
          >
            <DragHandleDots />
          </button>
        )}
      </td>
    );
  },
  NoteSelectionCell = function NoteSelectionCell({
    column,
    handlers,
    isSelected,
    model,
    note,
    noteLabel,
  }: NoteSelectionCellProperties): JSX.Element {
    const { onToggleSelection } = handlers,
      cell = resolveCellAttributes(model, column),
      handleSelectionCellClick = function handleSelectionCellClick(
        event: LockedReactMouseEvent<LockedHTMLTableCellElement>,
      ): void {
        event.stopPropagation();

        if (event.target === event.currentTarget) {
          onToggleSelection(note.id);
        }
      };

    // The 44px cell toggles its row's selection; a pointer on the box itself
    // Lands on the input's own change. See the stylesheet for the geometry.
    return (
      <td
        className={cell.elementClass}
        style={cell.style}
        onClick={handleSelectionCellClick}
      >
        <input
          aria-label={`Select ${noteLabel}`}
          checked={isSelected}
          onChange={() => {
            onToggleSelection(note.id);
          }}
          type="checkbox"
        />
      </td>
    );
  },
  NoteOrderCell = function NoteOrderCell({
    column,
    model,
    note,
  }: NoteOrderCellProperties): JSX.Element {
    const cell = resolveCellAttributes(model, column),
      orderTitle = resolveOrderTitle(note.display_order);

    return (
      <td className={cell.elementClass} style={cell.style} title={orderTitle}>
        {note.display_order ?? <span className="muted">-</span>}
      </td>
    );
  },
  NoteRowCell = function NoteRowCell({
    canMove,
    canMoveDown,
    canMoveUp,
    canReorder,
    column,
    handlers,
    isSelected,
    model,
    note,
    noteLabel,
    reorderRail,
    rowMarks,
  }: NoteRowCellProperties): JSX.Element | undefined {
    switch (column.kind) {
      case "reorder": {
        return (
          <NoteReorderCell
            canReorder={canReorder}
            column={column}
            handlers={handlers}
            model={model}
            note={note}
            noteLabel={noteLabel}
            reorderRail={reorderRail}
          />
        );
      }
      case "selection": {
        return (
          <NoteSelectionCell
            column={column}
            handlers={handlers}
            isSelected={isSelected}
            model={model}
            note={note}
            noteLabel={noteLabel}
          />
        );
      }
      case "order": {
        return <NoteOrderCell column={column} model={model} note={note} />;
      }
      case "thumbnail": {
        return (
          <NoteRowThumbnailCell
            column={column}
            handlers={handlers}
            model={model}
            note={note}
            noteLabel={noteLabel}
          />
        );
      }
      case "data": {
        return (
          <NoteRowDataCell
            column={column}
            handlers={handlers}
            model={model}
            note={note}
            rowMarks={rowMarks}
          />
        );
      }
      case "actions": {
        return (
          <NoteRowActionsCell
            canMove={canMove}
            canMoveDown={canMoveDown}
            canMoveUp={canMoveUp}
            canReorder={canReorder}
            column={column}
            handlers={handlers}
            model={model}
            note={note}
            noteLabel={noteLabel}
          />
        );
      }
      default: {
        return undefined;
      }
    }
  };

export default NoteRowCell;
