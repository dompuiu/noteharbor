import { type JSX, useState } from "react";
import type DomainTypes from "../types/domain";
import NoteRowCell from "./note-row-cells";
import type TableViewTypes from "../types/table-view";
import noteRowHelpersModule from "./note-row-helpers";
import noteRowModelModule from "../lib/note-row-model";

interface NoteRowProperties {
  readonly canMove: boolean;
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dropPlacement: TableViewTypes.DropPlacement | undefined;
  readonly findMarks: Readonly<Record<string, readonly string[]>> | undefined;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly index: number;
  readonly isActive: boolean;
  readonly isDragging: boolean;
  readonly isFindCurrent: boolean;
  readonly isSelected: boolean;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly reorderRail: boolean;
  readonly showGutter: boolean;
  readonly totalColumnCount: number;
}

interface CellBaseProperties {
  readonly canMove: boolean;
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
  readonly canReorder: boolean;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly noteLabel: string;
  readonly reorderRail: boolean;
  readonly rowMarks: Readonly<Record<string, readonly string[]>>;
}

interface RowEventHandlers {
  readonly onBlur: (
    event: LockedReactFocusEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly onClick: (
    event: LockedReactMouseEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly onDragLeave: (event: unknown) => void;
  readonly onDragOver: (event: unknown) => void;
  readonly onDrop: (event: unknown) => void;
  readonly onFocus: () => void;
  readonly onKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>,
  ) => void;
  readonly onMouseDown: () => void;
  readonly onMouseUp: () => void;
}

const { noteRowLabel } = noteRowModelModule,
  {
    TableDropPlaceholderRow,
    mergeRowMarks,
    resolveAriaCurrent,
    resolveAriaKeyshortcuts,
    resolveRowClassName,
    toDragHandler,
  } = noteRowHelpersModule,
  createRowBlurHandler = function createRowBlurHandler(
    properties: NoteRowProperties,
  ): (event: LockedReactFocusEvent<LockedHTMLTableRowElement>) => void {
    return function handleRowBlur(event): void {
      properties.handlers.onRowBlur(properties.note, event);
    };
  },
  createRowClickHandler = function createRowClickHandler(
    properties: NoteRowProperties,
  ): (event: LockedReactMouseEvent<LockedHTMLTableRowElement>) => void {
    return function handleRowClick(event): void {
      properties.handlers.onRowClick(properties.note, event);
    };
  },
  createRowDragLeaveHandler = function createRowDragLeaveHandler(
    properties: NoteRowProperties,
  ): (event: unknown) => void {
    return toDragHandler<LockedHTMLTableRowElement>(
      (event: LockedReactDragEvent<LockedHTMLTableRowElement>): void => {
        properties.handlers.onRowDragLeave(properties.note, event);
      },
    );
  },
  createRowDragOverHandler = function createRowDragOverHandler(
    properties: NoteRowProperties,
  ): (event: unknown) => void {
    return toDragHandler<LockedHTMLTableRowElement>(
      (event: LockedReactDragEvent<LockedHTMLTableRowElement>): void => {
        properties.handlers.onRowDragOver(properties.note, event);
      },
    );
  },
  createRowDropHandler = function createRowDropHandler(
    properties: NoteRowProperties,
  ): (event: unknown) => void {
    return toDragHandler<LockedHTMLTableRowElement>(
      (event: LockedReactDragEvent<LockedHTMLTableRowElement>): void => {
        properties.handlers.onRowDrop(properties.note, event);
      },
    );
  },
  createRowFocusHandler = function createRowFocusHandler(
    properties: NoteRowProperties,
  ): () => void {
    return function handleRowFocus(): void {
      properties.handlers.onRowFocus(properties.note);
    };
  },
  createRowKeyDownHandler = function createRowKeyDownHandler(
    properties: NoteRowProperties,
  ): (event: LockedReactKeyboardEvent<LockedHTMLTableRowElement>) => void {
    return function handleRowKeyDown(event): void {
      properties.handlers.onRowKeyDown(properties.note, event);
    };
  },
  createRowMouseDownHandler = function createRowMouseDownHandler(
    properties: NoteRowProperties,
  ): () => void {
    return function handleRowMouseDown(): void {
      properties.handlers.onRowMouseDown();
    };
  },
  createRowMouseUpHandler = function createRowMouseUpHandler(
    properties: NoteRowProperties,
  ): () => void {
    return function handleRowMouseUp(): void {
      properties.handlers.onRowMouseUp();
    };
  },
  buildRowEventHandlers = function buildRowEventHandlers(
    properties: NoteRowProperties,
  ): RowEventHandlers {
    return {
      onBlur: createRowBlurHandler(properties),
      onClick: createRowClickHandler(properties),
      onDragLeave: createRowDragLeaveHandler(properties),
      onDragOver: createRowDragOverHandler(properties),
      onDrop: createRowDropHandler(properties),
      onFocus: createRowFocusHandler(properties),
      onKeyDown: createRowKeyDownHandler(properties),
      onMouseDown: createRowMouseDownHandler(properties),
      onMouseUp: createRowMouseUpHandler(properties),
    };
  },
  buildRowAttributes = function buildRowAttributes(
    properties: NoteRowProperties,
  ): RowEventHandlers & {
    readonly "aria-current": "true" | undefined;
    readonly "aria-keyshortcuts": string | undefined;
    readonly "data-index": number;
    readonly tabIndex: number;
  } {
    return {
      ...buildRowEventHandlers(properties),
      "aria-current": resolveAriaCurrent(properties.isFindCurrent),
      "aria-keyshortcuts": resolveAriaKeyshortcuts(properties.reorderRail),
      "data-index": properties.index,
      tabIndex: 0,
    };
  },
  createRowReference = function createRowReference(
    properties: NoteRowProperties,
  ): (element: LockedHTMLTableRowElement | null) => void {
    return function rowReference(element): void {
      properties.handlers.onRowElement(properties.note.id, element);
    };
  },
  buildCellBaseProperties = function buildCellBaseProperties(
    properties: NoteRowProperties,
  ): CellBaseProperties {
    return {
      canMove: properties.canMove,
      canMoveDown: properties.canMoveDown,
      canMoveUp: properties.canMoveUp,
      canReorder: properties.canReorder,
      handlers: properties.handlers,
      model: properties.model,
      note: properties.note,
      noteLabel: noteRowLabel(properties.note),
      reorderRail: properties.reorderRail,
      rowMarks: mergeRowMarks(properties.findMarks, properties.model.marks),
    };
  },
  NoteRowColumns = function NoteRowColumns(
    properties: NoteRowProperties,
  ): JSX.Element {
    const baseProperties = buildCellBaseProperties(properties);
    return (
      <>
        {properties.columns.map((column) => {
          const returnValue = (
            <NoteRowCell
              {...baseProperties}
              column={column}
              isSelected={properties.isSelected}
              key={column.key}
            />
          );
          return returnValue;
        })}
      </>
    );
  },
  createRowFocusWithinHandler = function createRowFocusWithinHandler(
    setIsFocusWithin: (isFocusWithin: boolean) => void,
  ): (event: LockedReactFocusEvent<LockedHTMLTableRowElement>) => void {
    return function handleRowFocusWithin(event): void {
      const { target } = event;
      setIsFocusWithin(
        target instanceof HTMLElement && target.matches(":focus-visible"),
      );
    };
  },
  createRowBlurWithinHandler = function createRowBlurWithinHandler(
    setIsFocusWithin: (isFocusWithin: boolean) => void,
  ): (event: LockedReactFocusEvent<LockedHTMLTableRowElement>) => void {
    return function handleRowBlurWithin(event): void {
      const { currentTarget, relatedTarget } = event;
      if (
        !(relatedTarget instanceof Node) ||
        !currentTarget.contains(relatedTarget)
      ) {
        setIsFocusWithin(false);
      }
    };
  },
  buildNoteRowClassName = function buildNoteRowClassName(
    properties: NoteRowProperties,
    isFocusWithin: boolean,
  ): string {
    return resolveRowClassName({
      isActive: properties.isActive,
      isDragging: properties.isDragging,
      isFindCurrent: properties.isFindCurrent,
      isFocusWithin,
      isSelected: properties.isSelected,
      isZebra: properties.index % 2 === 1,
      showGutter: properties.showGutter,
    });
  },
  NoteRowElement = function NoteRowElement(
    properties: NoteRowProperties,
  ): JSX.Element {
    const [isFocusWithin, setIsFocusWithin] = useState(false);
    return (
      <tr
        {...buildRowAttributes(properties)}
        className={buildNoteRowClassName(properties, isFocusWithin)}
        onBlurCapture={createRowBlurWithinHandler(setIsFocusWithin)}
        onFocusCapture={createRowFocusWithinHandler(setIsFocusWithin)}
        ref={createRowReference(properties)}
      >
        <NoteRowColumns {...properties} />
        {properties.showGutter && (
          <td aria-hidden="true" className="table-gutter-cell" />
        )}
      </tr>
    );
  },
  NoteRowLayout = function NoteRowLayout(
    properties: NoteRowProperties,
  ): JSX.Element {
    return (
      <>
        {properties.dropPlacement === "before" && (
          <TableDropPlaceholderRow
            totalColumnCount={properties.totalColumnCount}
          />
        )}
        <NoteRowElement {...properties} />
        {properties.dropPlacement === "after" && (
          <TableDropPlaceholderRow
            totalColumnCount={properties.totalColumnCount}
          />
        )}
      </>
    );
  },
  noteRowPartsModule = {
    NoteRowLayout,
  };

export default noteRowPartsModule;
