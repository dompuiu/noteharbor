import { useId } from "react";
import type {
  FocusEvent as ReactFocusEvent,
  HTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  Ref,
  RefObject,
  TdHTMLAttributes,
  ThHTMLAttributes,
  UIEventHandler,
} from "react";
import type { Note, SortDirection, TableColumn } from "../types/domain";
import { TableRows } from "./TableRows";
import { TableScrollbar } from "./TableScrollbar";

type DropPlacement = "before" | "after";

interface ActionsMenuHandle {
  open: () => void;
}

interface RowHandlers {
  onActionsRef: (noteId: number, instance: ActionsMenuHandle | null) => void;
  onApplyTagFilter: (tagName: string, options?: { replace?: boolean }) => void;
  onCopyNote: (note: Note) => void;
  onDeleteNote: (noteId: number) => void;
  onEditNote: (noteId: number) => void;
  onInsertNoteAfter: (noteId: number) => void;
  onMoveNote: (noteId: number) => void;
  onOpenNote: (noteId: number) => void;
  onReorderNote: (noteId: number, direction: number) => void;
  onRowBlur: (note: Note, event: ReactFocusEvent<HTMLElement>) => void;
  onRowClick: (note: Note, event: ReactMouseEvent<HTMLElement>) => void;
  onRowElement: (noteId: number, element: HTMLElement | null) => void;
  onRowFocus: (note: Note) => void;
  onRowKeyDown: (note: Note, event: ReactKeyboardEvent<HTMLElement>) => void;
  onRowMouseDown: () => void;
  onRowMouseUp: () => void;
  onThumbElement: (noteId: number, element: HTMLElement | null) => void;
  onThumbEnter: (noteId: number) => void;
  onThumbLeave: (noteId: number) => void;
  onToggleSelection: (noteId: number) => void;
}

interface DragState {
  draggedNoteId: number | null;
  dropTarget: { noteId: number; placement: DropPlacement } | null;
}

interface TagPlan {
  visibleTags: Note["tags"];
  hiddenTags: Note["tags"];
}

interface NoteRowModel {
  cells: Map<string, TdHTMLAttributes<HTMLTableCellElement>>;
  frontThumb: string | null;
  marks: Record<string, string[]>;
  tagPlan: TagPlan | null;
}

interface TableSurfaceProps {
  activeNoteId: number | null;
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
  findCurrentNoteId: number | null;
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
    draggedNoteId: number | null,
    targetNoteId: number,
    placement: DropPlacement,
  ) => void | Promise<void>;
  onScroll: UIEventHandler<HTMLDivElement>;
  onVisibleChange: (visible: boolean) => void;
  reorderRail: boolean;
  rowCount: number;
  rowElementFor: (noteId: number) => HTMLTableRowElement | null;
  rowHeight: number;
  rowModelsByNoteId: { get: (noteId: number) => NoteRowModel | undefined };
  scrollHandlers: HTMLAttributes<HTMLDivElement>;
  scrollRef: RefObject<HTMLDivElement | null>;
  selectAllRef?: Ref<HTMLInputElement>;
  selectedIdSet: { has: (noteId: number) => boolean };
  showGutter: boolean;
  sortDirection: SortDirection;
  sortKey: string | null;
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
// the single scroller that owns both axes, the sticky header, the virtualized
// body, and the custom vertical scrollbar. Every screen that paints the notes
// table uses this one composition, so a column, a header cell or a scroll
// affordance can never drift between screens.
export function TableSurface({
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
  findBar = null,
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
  // itself lands on the input's own change.
  function handleSelectAllClick(event: ReactMouseEvent<HTMLTableCellElement>) {
    event.stopPropagation();

    if (event.target === event.currentTarget) {
      toggleAllVisible();
    }
  }

  return (
    <div className="table-viewport">
      {findBar}
      <div
        aria-label={ariaLabel}
        className="table-scroll-x"
        id={scrollId}
        role={ariaLabel ? "region" : undefined}
        {...scrollHandlers}
        onScroll={onScroll}
        ref={scrollRef}
      >
        <div
          className={`table-scroll-content${emptyView ? " is-empty-view" : ""}${
            bulkBarOpen ? " has-bulk-bar" : ""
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
              {showGutter ? (
                <col style={{ width: `${gutterWidth}px` }} />
              ) : null}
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
                    // three-dot button explains itself. Keep the name for
                    // assistive tech so the column is not anonymous.
                    const isActions = column.kind === "actions";

                    return (
                      <th
                        aria-label={isActions ? column.label : undefined}
                        key={column.key}
                        scope="col"
                        {...tableCellAttributes(column)}
                      >
                        {isActions ? null : column.label}
                      </th>
                    );
                  }

                  const isSorted = sortKey === column.key;

                  return (
                    <th
                      aria-sort={
                        isSorted
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      key={column.key}
                      scope="col"
                      {...tableCellAttributes(column)}
                    >
                      <button
                        className={`sort-button${isSorted ? " sort-button--active" : ""}`}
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
                {showGutter ? (
                  <th
                    aria-hidden="true"
                    className="table-gutter-cell"
                    scope="col"
                  />
                ) : null}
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
}
