import { type JSX, type UIEventHandler, useId } from "react";
import type DomainTypes from "../types/domain";
import TableRows from "./table-rows";
import TableScrollbar from "./table-scrollbar";
import type TableViewTypes from "../types/table-view";

interface TableScrollHandlers {
  readonly onClickCapture: (
    event: LockedReactMouseEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onLostPointerCapture: (
    event?: LockedReactPointerEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onMouseDown: (
    event: LockedReactMouseEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onPointerCancel: (
    event?: LockedReactPointerEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onPointerDown: (
    event: LockedReactPointerEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onPointerMove: (
    event: LockedReactPointerEvent<LockedHTMLDivElement>,
  ) => void;
  readonly onPointerUp: (
    event?: LockedReactPointerEvent<LockedHTMLDivElement>,
  ) => void;
}

interface TableSurfaceProperties {
  readonly activeNoteId: number | undefined;
  readonly allVisibleSelected: boolean;
  readonly ariaBusy: boolean;
  readonly ariaLabel?: string;
  readonly bottomSpacerHeight: number;
  readonly bulkBarOpen?: boolean;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly emptyContent: LockedReactNode;
  readonly emptyView: boolean;
  readonly findBar?: LockedReactNode;
  readonly findCurrentNoteId: number | undefined;
  readonly findMarksByNoteId: {
    readonly get: (
      noteId: number,
    ) => Record<string, readonly string[]> | undefined;
  };
  readonly gutterWidth: number;
  readonly handlers: TableViewTypes.RowHandlers;
  readonly loading: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly onFirstRow: () => void;
  readonly onLastRow: () => void;
  readonly onPage: (direction: number) => void;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly onScroll: UIEventHandler<LockedHTMLDivElement>;
  readonly onVisibleChange: (isVisible: boolean) => void;
  readonly reorderRail: boolean;
  readonly rowCount: number;
  readonly rowElementFor: (
    noteId: number,
  ) => LockedHTMLTableRowElement | undefined;
  readonly rowHeight: number;
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  readonly scrollHandlers: TableScrollHandlers;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly selectAllRef?: LockedReference<LockedHTMLInputElement>;
  readonly selectedIdSet: { readonly has: (noteId: number) => boolean };
  readonly showGutter: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly tableCellAttributes: (
    column: DomainTypes.TableColumn,
  ) => TableViewTypes.StickyCellAttributes;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
  readonly topSpacerHeight: number;
  readonly totalColumnCount: number;
  readonly virtualRows: readonly { readonly index: number }[];
}

interface TableHeaderContext {
  readonly allVisibleSelected: boolean;
  readonly handleSelectAllClick: (
    event: LockedReactMouseEvent<LockedHTMLTableCellElement>,
  ) => void;
  readonly selectAllRef: LockedReference<LockedHTMLInputElement> | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
}

interface TableHeaderProperties {
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly headerContext: TableHeaderContext;
  readonly showGutter: boolean;
  readonly tableCellAttributes: TableSurfaceProperties["tableCellAttributes"];
}

interface TableContentsProperties extends TableSurfaceProperties {
  readonly contentClassName: string;
  readonly headerContext: TableHeaderContext;
}

// The table card's viewport: the optional find bar floating over the rows,
// The single scroller that owns both axes, the sticky header, the virtualized
// Body, and the custom vertical scrollbar. Every screen that paints the notes
// Table uses this one composition, so a column, a header cell or a scroll
// Affordance can never drift between screens.
const tableViewportRole = function tableViewportRole(
    ariaLabel: string | undefined,
  ): "region" | undefined {
    if (ariaLabel !== undefined && ariaLabel !== "") {
      return "region";
    }
    return undefined;
  },
  tableScrollContentClassName = function tableScrollContentClassName(
    isEmptyView: boolean,
    isBulkBarOpen: boolean,
  ): string {
    let emptyClass = "",
      bulkClass = "";
    if (isEmptyView) {
      emptyClass = " is-empty-view";
    }

    if (isBulkBarOpen) {
      bulkClass = " has-bulk-bar";
    }
    return `table-scroll-content${emptyClass}${bulkClass}`;
  },
  createSelectAllClickHandler = function createSelectAllClickHandler(
    toggleAllVisible: () => void,
  ): (event: LockedReactMouseEvent<LockedHTMLTableCellElement>) => void {
    return function handleSelectAllClick(
      event: LockedReactMouseEvent<LockedHTMLTableCellElement>,
    ) {
      event.stopPropagation();

      if (event.target === event.currentTarget) {
        toggleAllVisible();
      }
    };
  },
  sortAriaValue = function sortAriaValue(
    isSorted: boolean,
    sortDirection: DomainTypes.SortDirection,
  ): "ascending" | "descending" | "none" {
    if (!isSorted) {
      return "none";
    }

    if (sortDirection === "asc") {
      return "ascending";
    }
    return "descending";
  },
  sortButtonClassName = function sortButtonClassName(
    isSorted: boolean,
  ): string {
    if (isSorted) {
      return " sort-button--active";
    }
    return "";
  },
  plainHeaderAriaLabel = function plainHeaderAriaLabel(
    column: DomainTypes.TableColumn,
  ): string | undefined {
    if (column.kind === "actions") {
      return column.label;
    }
    return undefined;
  },
  renderReorderHeaderCell = function renderReorderHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableSurfaceProperties["tableCellAttributes"],
  ): JSX.Element {
    return (
      <th
        key={column.key}
        scope="col"
        className={tableCellAttributes(column).elementClass}
        style={tableCellAttributes(column).style}
      />
    );
  },
  renderSelectionHeaderCell = function renderSelectionHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableSurfaceProperties["tableCellAttributes"],
    context: TableHeaderContext,
  ): JSX.Element {
    return (
      <th
        key={column.key}
        onClick={context.handleSelectAllClick}
        scope="col"
        className={tableCellAttributes(column).elementClass}
        style={tableCellAttributes(column).style}
      >
        <input
          aria-label="Select all visible rows"
          checked={context.allVisibleSelected}
          onChange={context.toggleAllVisible}
          ref={(element: LockedHTMLInputElement | null): void => {
            const reference = context.selectAllRef;
            if (typeof reference === "function") {
              reference(element);
            } else if (reference) {
              Reflect.set(reference, "current", element);
            }
          }}
          type="checkbox"
        />
      </th>
    );
  },
  renderPlainHeaderCell = function renderPlainHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableSurfaceProperties["tableCellAttributes"],
  ): JSX.Element {
    const isActions = column.kind === "actions",
      ariaLabel = plainHeaderAriaLabel(column);

    return (
      <th
        aria-label={ariaLabel}
        key={column.key}
        scope="col"
        className={tableCellAttributes(column).elementClass}
        style={tableCellAttributes(column).style}
      >
        {!isActions && column.label}
      </th>
    );
  },
  SortChevron = function SortChevron(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="sort-chevron"
        focusable="false"
        viewBox="0 0 24 24"
      >
        <path
          d="m6 15 6-6 6 6"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.4"
        />
      </svg>
    );
  },
  renderSortableHeaderCell = function renderSortableHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableSurfaceProperties["tableCellAttributes"],
    context: TableHeaderContext,
  ): JSX.Element {
    const isSorted = context.sortKey === column.key,
      resolvedAriaSort = sortAriaValue(isSorted, context.sortDirection),
      resolvedClassName = sortButtonClassName(isSorted);

    return (
      <th
        aria-sort={resolvedAriaSort}
        key={column.key}
        scope="col"
        className={tableCellAttributes(column).elementClass}
        style={tableCellAttributes(column).style}
      >
        <button
          className={`sort-button${resolvedClassName}`}
          onClick={() => {
            context.toggleSort(column.key);
          }}
          type="button"
        >
          {column.label}
          {/* Drawn on every sortable header: the stylesheet keeps
            it hidden until hover and lets the sorted column
            keep it visible. */}
          <SortChevron />
        </button>
      </th>
    );
  },
  renderColumnHeaderCell = function renderColumnHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableSurfaceProperties["tableCellAttributes"],
    context: TableHeaderContext,
  ): JSX.Element {
    if (column.kind === "reorder") {
      return renderReorderHeaderCell(column, tableCellAttributes);
    }

    if (column.kind === "selection") {
      return renderSelectionHeaderCell(column, tableCellAttributes, context);
    }

    if (!column.sortable) {
      return renderPlainHeaderCell(column, tableCellAttributes);
    }

    return renderSortableHeaderCell(column, tableCellAttributes, context);
  },
  TableHeader = function TableHeader({
    columns,
    headerContext,
    showGutter,
    tableCellAttributes,
  }: TableHeaderProperties): JSX.Element {
    return (
      <thead>
        <tr>
          {columns.map((column) =>
            renderColumnHeaderCell(column, tableCellAttributes, headerContext),
          )}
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
  TableContents = function TableContents({
    activeNoteId,
    ariaBusy,
    bottomSpacerHeight,
    canMove,
    canReorder,
    columnWidths,
    columns,
    contentClassName,
    dragStateRef,
    emptyContent,
    findCurrentNoteId,
    findMarksByNoteId,
    gutterWidth,
    handlers,
    headerContext,
    notes,
    onReorder,
    reorderRail,
    rowElementFor,
    rowModelsByNoteId,
    selectedIdSet,
    showGutter,
    tableCellAttributes,
    topSpacerHeight,
    totalColumnCount,
    virtualRows,
  }: TableContentsProperties): JSX.Element {
    return (
      <div className={contentClassName}>
        <table aria-busy={ariaBusy || undefined}>
          <TableColumnGroup
            columnWidths={columnWidths}
            columns={columns}
            gutterWidth={gutterWidth}
            showGutter={showGutter}
          />
          <TableHeader
            columns={columns}
            headerContext={headerContext}
            showGutter={showGutter}
            tableCellAttributes={tableCellAttributes}
          />
          <TableRows
            activeNoteId={activeNoteId}
            canMove={canMove}
            canReorder={canReorder}
            columns={columns}
            dragStateRef={dragStateRef}
            emptyContent={emptyContent}
            findCurrentNoteId={findCurrentNoteId}
            findMarksByNoteId={findMarksByNoteId}
            handlers={handlers}
            notes={notes}
            onReorder={onReorder}
            reorderRail={reorderRail}
            rowElementFor={rowElementFor}
            rowModelsByNoteId={rowModelsByNoteId}
            selectedIdSet={selectedIdSet}
            showGutter={showGutter}
            topSpacerHeight={topSpacerHeight}
            bottomSpacerHeight={bottomSpacerHeight}
            totalColumnCount={totalColumnCount}
            virtualRows={virtualRows}
          />
        </table>
      </div>
    );
  },
  TableSurface = function TableSurface(
    surfaceProperties: TableSurfaceProperties,
  ): JSX.Element {
    const {
        allVisibleSelected,
        ariaLabel,
        bulkBarOpen = false,
        emptyView,
        findBar,
        loading,
        onFirstRow,
        onLastRow,
        onPage,
        onScroll,
        onVisibleChange,
        rowCount,
        rowHeight,
        scrollHandlers,
        scrollRef,
        selectAllRef,
        sortDirection,
        sortKey,
        toggleAllVisible,
        toggleSort,
      } = surfaceProperties,
      scrollId = useId(),
      // The selection header cell is the select-all hit target; a click on the box
      // Itself lands on the input's own change.
      handleSelectAllClick = createSelectAllClickHandler(toggleAllVisible),
      resolvedRole = tableViewportRole(ariaLabel),
      contentClassName = tableScrollContentClassName(emptyView, bulkBarOpen),
      headerContext: TableHeaderContext = {
        allVisibleSelected,
        handleSelectAllClick,
        selectAllRef,
        sortDirection,
        sortKey,
        toggleAllVisible,
        toggleSort,
      };

    return (
      <div className="table-viewport">
        {findBar}
        <div
          aria-label={ariaLabel}
          className="table-scroll-x"
          id={scrollId}
          role={resolvedRole}
          {...scrollHandlers}
          onScroll={onScroll}
          ref={(element: LockedHTMLDivElement | null): void => {
            Reflect.set(scrollRef, "current", element);
          }}
        >
          <TableContents
            {...surfaceProperties}
            contentClassName={contentClassName}
            headerContext={headerContext}
          />
        </div>
        <TableScrollbar
          ariaControls={scrollId}
          loading={loading}
          onFirstRow={onFirstRow}
          onLastRow={onLastRow}
          onPage={onPage}
          onVisibleChange={onVisibleChange}
          rowCount={rowCount}
          rowHeight={rowHeight}
          scrollRef={scrollRef}
        />
      </div>
    );
  };

export default TableSurface;
