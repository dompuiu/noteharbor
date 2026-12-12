import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ComponentRef,
  DragEventHandler,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  Ref,
  RefObject,
} from "react";
import {
  computeFilterChipBudget,
  filterChipUnits,
} from "../lib/tableFilterChips";
import type {
  FilterCondition,
  FilterField,
  Note,
  SortDirection,
  TableColumn,
} from "../types/domain";
import { ColumnPicker } from "./ColumnPicker";
import { KeyboardShortcutsHelp } from "./KeyboardShortcutsHelp";
import { TableCard } from "./TableCard";
import { TableFilterBar } from "./TableFilterBar";
import { TableFindBar } from "./TableFindBar";
import { TableOverflowMenu } from "./TableOverflowMenu";
import { TableSurface } from "./TableSurface";

const rowHeightEstimate = 45;
const tableGutterWidth = 14;
// The rail's controls stop trying to keep their words below this card width
// and slide into the one overflow menu. It mirrors the stylesheet's
// `@container table-shell (max-width: 959px)` check, the same content box, so
// the menu mounts exactly when the standalone view controls hide.
const compactRailWidth = 959;

export type NotesTableController = ReturnType<
  typeof import("../lib/useNotesTable").useNotesTable
>;

type DropPlacement = "before" | "after";

export interface DragState {
  draggedNoteId: number | null;
  dropTarget: { noteId: number; placement: DropPlacement } | null;
}

export interface ActionsMenuHandle {
  open: () => void;
}

export interface RowHandlers {
  onActionsRef: (noteId: number, instance: ActionsMenuHandle | null) => void;
  onApplyTagFilter: (
    tagName: string,
    options?: { replace?: boolean },
  ) => void;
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

export interface TableSurfaceView {
  allVisibleSelected: boolean;
  ariaBusy: boolean;
  canMove: boolean;
  canReorder: boolean;
  dragStateRef: RefObject<unknown>;
  loading: boolean;
  onReorder: (
    draggedNoteId: number | null,
    targetNoteId: number,
    placement: DropPlacement,
  ) => void | Promise<void>;
  reorderRail: boolean;
  selectAllRef?: Ref<HTMLInputElement>;
  selectedIdSet: { has: (noteId: number) => boolean };
  sortDirection: SortDirection;
  sortKey: string | null;
  toggleAllVisible: () => void;
  toggleSort: (key: string) => void;
}

export type ConditionsUpdater =
  | FilterCondition[]
  | ((current: FilterCondition[]) => FilterCondition[]);

export interface FilterBarController {
  conditions: FilterCondition[];
  defaultField?: FilterField;
  hasRows?: boolean;
  onConditionsChange: (updater: ConditionsUpdater) => void;
  onFirstRow?: () => void;
  searchColumns: TableColumn[];
  tagNames: string[];
}

export interface NotesTableViewProps {
  ariaLabel?: string;
  body?: ReactNode;
  bulkBar?: ReactNode;
  canResetView?: boolean;
  cardClassName?: string;
  columns: TableColumn[];
  emptyContent: ReactNode;
  emptyView?: boolean;
  filterBar: FilterBarController;
  filterBarRef?: Ref<ComponentRef<typeof TableFilterBar>>;
  focusAnchorRef?: Ref<HTMLElement>;
  footerAnnouncer?: ReactNode;
  footerHint?: ReactNode;
  footerStatus?: ReactNode;
  footerSummary?: ReactNode;
  handlers: RowHandlers;
  hideableColumns: TableColumn[];
  lastVisibleDataColumnKey: string | null;
  onCloseShortcuts: () => void;
  onDragOver?: DragEventHandler<HTMLDivElement>;
  onResetView?: () => void;
  onToggleColumn: (key: string) => void;
  railStart?: ReactNode;
  resetTitle?: string;
  rows: Note[];
  shellRef?: Ref<HTMLDivElement>;
  showShortcutsHelp?: boolean;
  showToolbar?: boolean;
  showToolbarShortcuts?: boolean;
  surface: TableSurfaceView;
  table: NotesTableController;
  visibleColumnKeys: string[];
}

// The one notes table view: the card, its rail, the find bar, the virtualized
// surface and the footer. Both the Table screen and the All notes screen
// render this; they differ only in the controller data, the chrome above the
// card, and the status they report.
export function NotesTableView({
  ariaLabel,
  body = null,
  cardClassName = "",
  bulkBar = null,
  canResetView = false,
  columns,
  emptyContent,
  emptyView = false,
  filterBar,
  filterBarRef,
  focusAnchorRef,
  footerAnnouncer = null,
  footerHint = null,
  footerStatus = null,
  footerSummary = null,
  handlers,
  hideableColumns,
  lastVisibleDataColumnKey,
  onCloseShortcuts,
  onDragOver,
  onResetView,
  onToggleColumn,
  railStart = null,
  resetTitle = "Clears filters, sort and selection — keeps your columns",
  rows,
  shellRef,
  showShortcutsHelp = false,
  showToolbar = true,
  showToolbarShortcuts = true,
  surface,
  table,
  visibleColumnKeys,
}: NotesTableViewProps) {
  const { columnPan, cursor, find } = table;
  const railWidth = table.tableWidth ?? null;
  const compactRail = railWidth != null && railWidth <= compactRailWidth;
  // The rail's chrome (field, find, controls) belongs to a loaded table; the
  // loading and failed states put their own body in the card instead.
  const railChrome = showToolbar && !body;
  // The trailing cluster's own width decides whether the chips can share the
  // field's line or have to take one of their own. It changes with the
  // container query (words, icons, the one menu), so it is measured.
  const railActionsRef = useRef<HTMLDivElement | null>(null);
  const [railActionsWidth, setRailActionsWidth] = useState<number | null>(null);
  const emptyRow = emptyView ? (
    <tr className="table-empty-row">
      <td className="table-empty-cell" colSpan={table.totalColumnCount}>
        <div className="table-empty-frame">{emptyContent}</div>
      </td>
    </tr>
  ) : null;

  useEffect(() => {
    const node = railActionsRef.current;

    if (!node || typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const measure = () => {
      const nextWidth = node.getBoundingClientRect().width;
      setRailActionsWidth((current) =>
        current === nextWidth ? current : nextWidth,
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [railChrome]);

  // One unit per committed condition: the chips stay beside the field only
  // while every one of them fits there. The first `+N` the inline line would
  // need sends them to their own row.
  const chipUnits = useMemo(
    () => filterChipUnits(filterBar.conditions ?? []),
    [filterBar.conditions],
  );
  const chipLayout = computeFilterChipBudget({
    actionsWidth: railActionsWidth,
    railWidth,
    units: chipUnits,
  });

  return (
    <>
      <TableCard
        cardClassName={cardClassName}
        chipsOwnLine={chipLayout.ownLine}
        focusAnchorRef={focusAnchorRef}
        onDragOver={onDragOver}
        railActions={
          railChrome ? (
            <>
              {railStart}
              <button
                aria-label="Find in this view"
                className="button table-find-toggle"
                data-shortcut="Ctrl+F"
                onClick={find.open}
                title="Find in this view (Ctrl/Cmd+F)"
                type="button"
              >
                <svg
                  aria-hidden="true"
                  fill="none"
                  focusable="false"
                  height="15"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="1.9"
                  viewBox="0 0 24 24"
                  width="15"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <span className="table-find-toggle-label">Find</span>
              </button>
              {canResetView ? (
                <button
                  aria-label="Reset view"
                  className="button table-reset-toggle"
                  onClick={onResetView}
                  title={resetTitle}
                  type="button"
                >
                  <svg
                    aria-hidden="true"
                    fill="none"
                    focusable="false"
                    height="15"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                    width="15"
                  >
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                  <span className="table-rail-button-label">Reset view</span>
                </button>
              ) : null}
              <ColumnPicker
                columns={hideableColumns}
                disabledColumnKey={lastVisibleDataColumnKey}
                onToggle={onToggleColumn}
                visibleColumnKeys={visibleColumnKeys}
              />
              {compactRail ? (
                <TableOverflowMenu
                  canResetView={canResetView}
                  columns={hideableColumns}
                  disabledColumnKey={lastVisibleDataColumnKey}
                  onResetView={onResetView}
                  onToggleColumn={onToggleColumn}
                  resetTitle={resetTitle}
                  visibleColumnKeys={visibleColumnKeys}
                />
              ) : null}
            </>
          ) : null
        }
        railActionsRef={railActionsRef}
        railControls={
          railChrome ? (
            <TableFilterBar
              availableWidth={chipLayout.availableWidth}
              chipUnits={chipUnits}
              conditions={filterBar.conditions}
              defaultField={filterBar.defaultField}
              hasRows={filterBar.hasRows ?? rows.length > 0}
              onConditionsChange={filterBar.onConditionsChange}
              onFirstRow={filterBar.onFirstRow ?? cursor.focusFirstRow}
              ref={filterBarRef}
              searchColumns={filterBar.searchColumns}
              tagNames={filterBar.tagNames}
            />
          ) : null
        }
        shellRef={shellRef}
        shortcuts={
          showShortcutsHelp ? (
            <KeyboardShortcutsHelp onClose={onCloseShortcuts} />
          ) : null
        }
      >
        {body ?? (
          <>
            <TableSurface
              activeNoteId={cursor.activeNoteId}
              allVisibleSelected={surface.allVisibleSelected}
              ariaBusy={surface.ariaBusy}
              ariaLabel={ariaLabel}
              bottomSpacerHeight={cursor.bottomSpacerHeight}
              bulkBarOpen={Boolean(bulkBar)}
              canMove={surface.canMove}
              canReorder={surface.canReorder}
              columnWidths={table.columnWidths}
              columns={columns}
              dragStateRef={surface.dragStateRef as unknown as RefObject<DragState>}
              emptyContent={emptyRow}
              emptyView={emptyView}
              findBar={
                find.isOpen ? <TableFindBar {...find.barProps} /> : null
              }
              findCurrentNoteId={find.currentMatchId}
              findMarksByNoteId={find.marksByNoteId}
              gutterWidth={tableGutterWidth}
              handlers={handlers}
              loading={surface.loading}
              notes={rows}
              onFirstRow={cursor.focusFirstRow}
              onLastRow={cursor.focusLastRow}
              onPage={cursor.pageRows}
              onReorder={surface.onReorder}
              onScroll={() => columnPan.syncColumnScroll()}
              onVisibleChange={table.setVScrollVisible}
              reorderRail={surface.reorderRail}
              rowCount={rows.length}
              rowElementFor={(noteId: number) =>
                (cursor.rowElementMapRef.current.get(noteId) as
                  | HTMLTableRowElement
                  | undefined) ?? null
              }
              rowHeight={rowHeightEstimate}
              rowModelsByNoteId={table.rowModelsByNoteId}
              scrollHandlers={columnPan.scrollHandlers}
              scrollRef={cursor.scrollRef}
              selectAllRef={surface.selectAllRef}
              selectedIdSet={surface.selectedIdSet}
              showGutter={table.vScrollVisible}
              sortDirection={surface.sortDirection}
              sortKey={surface.sortKey}
              tableCellAttributes={table.tableCellAttributes}
              toggleAllVisible={surface.toggleAllVisible}
              toggleSort={surface.toggleSort}
              topSpacerHeight={cursor.topSpacerHeight}
              totalColumnCount={table.totalColumnCount}
              virtualRows={cursor.virtualRows}
            />
            {bulkBar}
          </>
        )}
      </TableCard>
      {body ? null : (
        <div className="table-footer-hint">
          {footerAnnouncer}
          <span
            aria-atomic="true"
            aria-live="polite"
            className="table-footer-summary"
          >
            {footerSummary}
          </span>
          <span className="table-footer-right">
            {footerStatus}
            <span className="table-footer-keys">
              {footerHint}
              {rows.length ? (
                <span className="table-footer-segment">
                  <kbd>&uarr;</kbd> <kbd>&darr;</kbd> to browse
                </span>
              ) : null}
              {columnPan.columnPanAvailable ? (
                <span className="table-footer-segment">
                  <kbd>&larr;</kbd> <kbd>&rarr;</kbd> to pan
                </span>
              ) : null}
              {showToolbarShortcuts ? (
                <span className="table-footer-segment">
                  <kbd>?</kbd> shortcuts
                </span>
              ) : null}
            </span>
          </span>
        </div>
      )}
    </>
  );
}
