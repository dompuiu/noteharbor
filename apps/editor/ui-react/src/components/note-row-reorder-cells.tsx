import type DomainTypes from "../types/domain";
import type { JSX } from "react";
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

const {
    DragHandleDots,
    resolveCellAttributes,
    resolveOrderTitle,
    toDragHandler,
  } = noteRowHelpersModule,
  stopCellClick = function stopCellClick(
    event: LockedReactMouseEvent<LockedHTMLTableCellElement>,
  ): void {
    event.stopPropagation();
  },
  stopButtonClick = function stopButtonClick(
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ): void {
    event.stopPropagation();
  },
  createDragStartHandler = function createDragStartHandler(
    properties: NoteReorderCellProperties,
  ): (event: LockedReactDragEvent<LockedHTMLButtonElement>) => void {
    return function handleDragStart(event): void {
      properties.handlers.onDragStart(properties.note, event);
    };
  },
  createDragEndHandler = function createDragEndHandler(
    properties: NoteReorderCellProperties,
  ): () => void {
    return function handleDragEnd(): void {
      properties.handlers.onDragEnd();
    };
  },
  ReorderHandleButton = function ReorderHandleButton(
    properties: NoteReorderCellProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={`Reorder ${properties.noteLabel}`}
        className="drag-handle"
        draggable={properties.canReorder}
        onClick={stopButtonClick}
        onDragEnd={createDragEndHandler(properties)}
        onDragStart={toDragHandler(createDragStartHandler(properties))}
        tabIndex={-1}
        title="Drag to reorder · Alt+Up/Down to move"
        type="button"
      >
        <DragHandleDots />
      </button>
    );
  },
  NoteReorderCell = function NoteReorderCell(
    properties: NoteReorderCellProperties,
  ): JSX.Element {
    const cell = resolveCellAttributes(properties.model, properties.column);
    return (
      <td
        className={cell.elementClass}
        onClick={stopCellClick}
        style={cell.style}
      >
        {properties.reorderRail && <ReorderHandleButton {...properties} />}
      </td>
    );
  },
  createSelectionCellClickHandler = function createSelectionCellClickHandler(
    properties: NoteSelectionCellProperties,
  ): (event: LockedReactMouseEvent<LockedHTMLTableCellElement>) => void {
    return function handleSelectionCellClick(event): void {
      event.stopPropagation();
      if (event.target === event.currentTarget) {
        properties.handlers.onToggleSelection(properties.note.id);
      }
    };
  },
  createSelectionToggleHandler = function createSelectionToggleHandler(
    properties: NoteSelectionCellProperties,
  ): () => void {
    return function handleSelectionToggle(): void {
      properties.handlers.onToggleSelection(properties.note.id);
    };
  },
  // The 44px cell toggles its row's selection; a pointer on the box itself
  // Lands on the input's own change. See the stylesheet for the geometry.
  NoteSelectionCell = function NoteSelectionCell(
    properties: NoteSelectionCellProperties,
  ): JSX.Element {
    const cell = resolveCellAttributes(properties.model, properties.column);
    return (
      <td
        className={cell.elementClass}
        onClick={createSelectionCellClickHandler(properties)}
        style={cell.style}
      >
        <input
          aria-label={`Select ${properties.noteLabel}`}
          checked={properties.isSelected}
          onChange={createSelectionToggleHandler(properties)}
          type="checkbox"
        />
      </td>
    );
  },
  NoteOrderCell = function NoteOrderCell(
    properties: NoteOrderCellProperties,
  ): JSX.Element {
    const cell = resolveCellAttributes(properties.model, properties.column),
      orderTitle = resolveOrderTitle(properties.note.display_order);
    return (
      <td className={cell.elementClass} style={cell.style} title={orderTitle}>
        {properties.note.display_order ?? <span className="muted">-</span>}
      </td>
    );
  },
  noteRowReorderCellsModule = {
    NoteOrderCell,
    NoteReorderCell,
    NoteSelectionCell,
  };

export default noteRowReorderCellsModule;
