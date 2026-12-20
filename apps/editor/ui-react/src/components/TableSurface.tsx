import { useId } from "react";
import type {
  HTMLAttributes,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  Ref,
  RefObject,
  ThHTMLAttributes,
  UIEventHandler,
} from "react";
import type { Note, SortDirection, TableColumn } from "../types/domain";
import type {
  DragState,
  DropPlacement,
  NoteRowModel,
  RowHandlers,
} from "../types/tableView";
import { TableRows } from "./TableRows";
import { TableScrollbar } from "./TableScrollbar";

interface TableSurfaceProps {
  activeNoteId: number | undefined;
  allVisibleSelected: boolean;
  ariaBusy: boolean;
  ariaLabel?: string;
  bottomSpacerHeight: number;
  bulkBarOpen?: boolean;
  canMove: boolean;
  canReorder: boolean;
  columnWidths: Record<string, number>;
  columns: TableColumn[];
  dragStateRef: RefObject<DragState>;
  emptyContent: ReactNode;
  emptyView: boolean;
  findBar?: ReactNode;
  findCurrentNoteId: number | undefined;
  findMarksByNoteId: {
    get: (noteId: number) => Record<string, string[]> | undefined;
  };
  gutterWidth: number;
  handlers: RowHandlers;
  loading: boolean;
  notes: Note[];
  onFirstRow: () => void;
  onLastRow: () => void;
  onPage: (direction: number) => void;
  onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: DropPlacement,
  ) => void | Promise<void>;
  onScroll: UIEventHandler<HTMLDivElement>;
  onVisibleChange: (visible: boolean) => void;
  reorderRail: boolean;
  rowCount: number;
  rowElementFor: (noteId: number) => HTMLTableRowElement | undefined;
  rowHeight: number;
  rowModelsByNoteId: { get: (noteId: number) => NoteRowModel | undefined };
  scrollHandlers: HTMLAttributes<HTMLDivElement>;
  scrollRef: RefObject<HTMLDivElement | null>;
  selectAllRef?: Ref<HTMLInputElement>;
  selectedIdSet: { has: (noteId: number) => boolean };
  showGutter: boolean;
  sortDirection: SortDirection;
  sortKey: string | undefined;
  tableCellAttributes: (
    column: TableColumn,
  ) => ThHTMLAttributes<HTMLTableCellElement>;
  toggleAllVisible: () => void;
  toggleSort: (key: string) => void;
  topSpacerHeight: number;
  totalColumnCount: number;
  virtualRows: { index: number }[];
}

// The table card's viewport: the optional find bar floating over the rows,
// The single scroller that owns both axes, the sticky header, the virtualized
// Body, and the custom vertical scrollbar. Every screen that paints the notes
// Table uses this one composition, so a column, a header cell or a scroll
// Affordance can never drift between screens.
export const TableSurface = function TableSurface({
  activeNoteId,
  allVisibleSelected,
  ariaBusy,
  ariaLabel,
  bottomSpacerHeight,
  bulkBarOpen = false,
  canMove,
  canReorder,
  columnWidths,
  columns,
  dragStateRef,
  emptyContent,
  emptyView,
  findBar,
  findCurrentNoteId,
  findMarksByNoteId,
  gutterWidth,
  handlers,
  loading,
  notes,
  onFirstRow,
  onLastRow,
  onPage,
  onReorder,
  onScroll,
  onVisibleChange,
  reorderRail,
  rowCount,
  rowElementFor,
  rowHeight,
  rowModelsByNoteId,
  scrollHandlers,
  scrollRef,
  selectAllRef,
  selectedIdSet,
  showGutter,
  sortDirection,
  sortKey,
  tableCellAttributes,
  toggleAllVisible,
  toggleSort,
  topSpacerHeight,
  totalColumnCount,
  virtualRows,
}: TableSurfaceProps) {
  const scrollId = useId();

  // The selection header cell is the select-all hit target; a click on the box
  // Itself lands on the input's own change.
  let handleSelectAllClick = function handleSelectAllClick(
      event: ReactMouseEvent<HTMLTableCellElement>,
    ) {
      event.stopPropagation();

      if (event.target === event.currentTarget) {
        toggleAllVisible();
      }
    },
    resolvedRole,
    resolvedClassName,
    resolvedClassName2;

  if (ariaLabel) {
    resolvedRole = "region";
  } else {
    resolvedRole = undefined;
  }

  if (emptyView) {
    resolvedClassName = " is-empty-view";
  } else {
    resolvedClassName = "";
  }

  if (bulkBarOpen) {
    resolvedClassName2 = " has-bulk-bar";
  } else {
    resolvedClassName2 = "";
  }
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
        <div
          className={`table-scroll-content${resolvedClassName}${
            resolvedClassName2
          }`}
        >
          <table aria-busy={ariaBusy || undefined}>
            <colgroup>
              {columns.map((column) => (
                <col
                  key={column.key}
                  style={{
                    width: `${columnWidths[column.key] ?? 0}px`,
                  }}
                />
              ))}
              {Boolean(showGutter) && (
                <col style={{ width: `${gutterWidth}px` }} />
              )}
            </colgroup>
            <thead>
              <tr>
                {columns.map((column) => {
                  if (column.kind === "reorder") {
                    return (
                      <th
                        key={column.key}
                        scope="col"
                        {...tableCellAttributes(column)}
                      />
                    );
                  }

                  if (column.kind === "selection") {
                    return (
                      <th
                        key={column.key}
                        onClick={handleSelectAllClick}
                        scope="col"
                        {...tableCellAttributes(column)}
                      >
                        <input
                          aria-label="Select all visible rows"
                          checked={allVisibleSelected}
                          onChange={toggleAllVisible}
                          ref={selectAllRef}
                          type="checkbox"
                        />
                      </th>
                    );
                  }

                  if (!column.sortable) {
                    // The actions column carries no visible label: the
                    // Three-dot button explains itself. Keep the name for
                    // Assistive tech so the column is not anonymous.
                    const isActions = column.kind === "actions";

                    let resolvedAriaLabel;
                    if (isActions) {
                      resolvedAriaLabel = column.label;
                    } else {
                      resolvedAriaLabel = undefined;
                    }
                    return (
                      <th
                        aria-label={resolvedAriaLabel}
                        key={column.key}
                        scope="col"
                        {...tableCellAttributes(column)}
                      >
                        {!isActions && column.label}
                      </th>
                    );
                  }

                  const isSorted = sortKey === column.key;

                  let resolvedAriaSort: "ascending" | "descending" | "none",
                    resolvedClassName;
                  if (isSorted) {
                    if (sortDirection === "asc") {
                      resolvedAriaSort = "ascending";
                    } else {
                      resolvedAriaSort = "descending";
                    }
                  } else {
                    resolvedAriaSort = "none";
                  }

                  if (isSorted) {
                    resolvedClassName = " sort-button--active";
                  } else {
                    resolvedClassName = "";
                  }
                  return (
                    <th
                      aria-sort={resolvedAriaSort}
                      key={column.key}
                      scope="col"
                      {...tableCellAttributes(column)}
                    >
                      <button
                        className={`sort-button${resolvedClassName}`}
                        onClick={() => toggleSort(column.key)}
                        type="button"
                      >
                        {column.label}
                        {/* Drawn on every sortable header: the stylesheet keeps
                            it hidden until hover and lets the sorted column
                            keep it visible. */}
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
                      </button>
                    </th>
                  );
                })}
                {Boolean(showGutter) && (
                  <th
                    aria-hidden="true"
                    className="table-gutter-cell"
                    scope="col"
                  />
                )}
              </tr>
            </thead>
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
