import {
  type HTMLAttributes,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  type UIEventHandler,
  useId,
} from "react";
import type DomainTypes from "../types/domain";
import TableRows from "./table-rows";
import TableScrollbar from "./table-scrollbar";
import type TableViewTypes from "../types/table-view";

interface TableSurfaceProperties {
  activeNoteId: number | undefined;
  allVisibleSelected: boolean;
  ariaBusy: boolean;
  ariaLabel?: string;
  bottomSpacerHeight: number;
  bulkBarOpen?: boolean;
  canMove: boolean;
  canReorder: boolean;
  columnWidths: Record<string, number>;
  columns: DomainTypes.TableColumn[];
  dragStateRef: RefObject<TableViewTypes.DragState>;
  emptyContent: ReactNode;
  emptyView: boolean;
  findBar?: ReactNode;
  findCurrentNoteId: number | undefined;
  findMarksByNoteId: {
    get: (noteId: number) => Record<string, string[]> | undefined;
  };
  gutterWidth: number;
  handlers: TableViewTypes.RowHandlers;
  loading: boolean;
  notes: DomainTypes.Note[];
  onFirstRow: () => void;
  onLastRow: () => void;
  onPage: (direction: number) => void;
  onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  onScroll: UIEventHandler<HTMLDivElement>;
  onVisibleChange: (isVisible: boolean) => void;
  reorderRail: boolean;
  rowCount: number;
  rowElementFor: (noteId: number) => HTMLTableRowElement | undefined;
  rowHeight: number;
  rowModelsByNoteId: {
    get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  scrollHandlers: HTMLAttributes<HTMLDivElement>;
  scrollRef: RefObject<HTMLDivElement | null>;
  selectAllRef?: Ref<HTMLInputElement>;
  selectedIdSet: { has: (noteId: number) => boolean };
  showGutter: boolean;
  sortDirection: DomainTypes.SortDirection;
  sortKey: string | undefined;
  tableCellAttributes: (
    column: DomainTypes.TableColumn,
  ) => TableViewTypes.StickyCellAttributes;
  toggleAllVisible: () => void;
  toggleSort: (key: string) => void;
  topSpacerHeight: number;
  totalColumnCount: number;
  virtualRows: { index: number }[];
}

interface TableHeaderContext {
  allVisibleSelected: boolean;
  handleSelectAllClick: (event: ReactMouseEvent<HTMLTableCellElement>) => void;
  selectAllRef: Ref<HTMLInputElement> | undefined;
  sortDirection: DomainTypes.SortDirection;
  sortKey: string | undefined;
  toggleAllVisible: () => void;
  toggleSort: (key: string) => void;
}

interface TableHeaderProperties {
  columns: DomainTypes.TableColumn[];
  headerContext: TableHeaderContext;
  showGutter: boolean;
  tableCellAttributes: TableSurfaceProperties["tableCellAttributes"];
}

interface TableContentsProperties extends TableSurfaceProperties {
  contentClassName: string;
  headerContext: TableHeaderContext;
}

// The table card's viewport: the optional find bar floating over the rows,
// The single scroller that owns both axes, the sticky header, the virtualized
// Body, and the custom vertical scrollbar. Every screen that paints the notes
// Table uses this one composition, so a column, a header cell or a scroll
// Affordance can never drift between screens.
const tableViewportRole = function tableViewportRole(
    ariaLabel: string | undefined,
  ): "region" | undefined {
    if (ariaLabel) {
      return "region";
    }
    return undefined;
  },
  tableScrollContentClassName = function tableScrollContentClassName(
    isEmptyView: boolean,
    isBulkBarOpen: boolean,
  ): string {
    let emptyClass, bulkClass;
    if (isEmptyView) {
      emptyClass = " is-empty-view";
    } else {
      emptyClass = "";
    }

    if (isBulkBarOpen) {
      bulkClass = " has-bulk-bar";
    } else {
      bulkClass = "";
    }
    return `table-scroll-content${emptyClass}${bulkClass}`;
  },
  createSelectAllClickHandler = function createSelectAllClickHandler(
    toggleAllVisible: () => void,
  ): (event: ReactMouseEvent<HTMLTableCellElement>) => void {
    return function handleSelectAllClick(
      event: ReactMouseEvent<HTMLTableCellElement>,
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
  ): ReactNode {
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
  ): ReactNode {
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
          ref={context.selectAllRef}
          type="checkbox"
        />
      </th>
    );
  },
  renderPlainHeaderCell = function renderPlainHeaderCell(
    column: DomainTypes.TableColumn,
    tableCellAttributes: TableSurfaceProperties["tableCellAttributes"],
  ): ReactNode {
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
  SortChevron = function SortChevron() {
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
  ): ReactNode {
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
          onClick={() => context.toggleSort(column.key)}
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
  ): ReactNode {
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
  }: TableHeaderProperties) {
    return (
      <thead>
        <tr>
          {columns.map((column) =>
            renderColumnHeaderCell(column, tableCellAttributes, headerContext),
          )}
          {Boolean(showGutter) && (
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
    columnWidths: Record<string, number>;
    columns: DomainTypes.TableColumn[];
    gutterWidth: number;
    showGutter: boolean;
  }) {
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
        {Boolean(showGutter) && <col style={{ width: `${gutterWidth}px` }} />}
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
  }: TableContentsProperties) {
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
  ) {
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
          ref={scrollRef}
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
