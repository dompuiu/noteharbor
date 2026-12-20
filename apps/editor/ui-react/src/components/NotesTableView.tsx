import { useEffect, useMemo, useRef, useState } from "react";
import type { useNotesTable } from "../lib/useNotesTable";
import type {
  ComponentRef,
  DragEventHandler,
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
import type {
  ConditionsUpdater,
  DragState,
  DropPlacement,
  RowHandlers,
} from "../types/tableView";

export type {
  ConditionsUpdater,
  DragState,
  RowHandlers,
} from "../types/tableView";

let rowHeightEstimate = 45,
  tableGutterWidth = 14,
  // The rail's controls stop trying to keep their words below this card width
  // And slide into the one overflow menu. It mirrors the stylesheet's
  // `@container table-shell (max-width: 959px)` check, the same content box, so
  // The menu mounts exactly when the standalone view controls hide.
  compactRailWidth = 959;

// The one notes table view: the card, its rail, the find bar, the virtualized
// Surface and the footer. Both the Table screen and the All notes screen
// Render this; they differ only in the controller data, the chrome above the
// Card, and the status they report.
export const NotesTableView = function NotesTableView({
  ariaLabel,
  body,
  cardClassName = "",
  bulkBar,
  canResetView = false,
  columns,
  emptyContent,
  emptyView = false,
  filterBar,
  filterBarRef,
  focusAnchorRef,
  footerAnnouncer,
  footerHint,
  footerStatus,
  footerSummary,
  handlers,
  hideableColumns,
  lastVisibleDataColumnKey,
  onCloseShortcuts,
  onDragOver,
  onResetView,
  onToggleColumn,
  railStart,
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
  const { columnPan, cursor, find } = table,
    railWidth = table.tableWidth ?? undefined,
    compactRail = railWidth != undefined && railWidth <= compactRailWidth,
    // The rail's chrome (field, find, controls) belongs to a loaded table; the
    // Loading and failed states put their own body in the card instead.
    railChrome = showToolbar && !body,
    // The trailing cluster's own width decides whether the chips can share the
    // Field's line or have to take one of their own. It changes with the
    // Container query (words, icons, the one menu), so it is measured.
    railActionsRef = useRef<HTMLDivElement | null>(null),
    [railActionsWidth, setRailActionsWidth] = useState<number | undefined>(
      undefined,
    );
  let emptyRow;
  if (emptyView) {
    emptyRow = (
      <tr className="table-empty-row">
        <td className="table-empty-cell" colSpan={table.totalColumnCount}>
          <div className="table-empty-frame">{emptyContent}</div>
        </td>
      </tr>
    );
  } else {
    emptyRow = undefined;
  }

  useEffect(() => {
    const node = railActionsRef.current;

    if (!node || typeof ResizeObserver === "undefined") {
      return;
    }

    {
      const measure = () => {
        const nextWidth = node.getBoundingClientRect().width;
        setRailActionsWidth((current) => {
          if (current === nextWidth) {
            return current;
          }
          return nextWidth;
        });
      };

      measure();
      {
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
      }
    }
  }, [railChrome]);

  // One unit per committed condition: the chips stay beside the field only
  // While every one of them fits there. The first `+N` the inline line would
  // Need sends them to their own row.
  {
    const chipUnits = useMemo(
        () => filterChipUnits(filterBar.conditions),
        [filterBar.conditions],
      ),
      chipLayout = computeFilterChipBudget({
        actionsWidth: railActionsWidth,
        railWidth,
        units: chipUnits,
      });

    let resolvedRailActions,
      resolvedRailControls,
      resolvedShortcuts,
      resolvedFindBar,
      content;
    if (railChrome) {
      resolvedRailActions = (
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
          {Boolean(canResetView) && (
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
          )}
          <ColumnPicker
            columns={hideableColumns}
            disabledColumnKey={lastVisibleDataColumnKey}
            onToggle={onToggleColumn}
            visibleColumnKeys={visibleColumnKeys}
          />
          {Boolean(compactRail) && (
            <TableOverflowMenu
              canResetView={canResetView}
              columns={hideableColumns}
              disabledColumnKey={lastVisibleDataColumnKey}
              onResetView={onResetView}
              onToggleColumn={onToggleColumn}
              resetTitle={resetTitle}
              visibleColumnKeys={visibleColumnKeys}
            />
          )}
        </>
      );
    } else {
      resolvedRailActions = undefined;
    }

    if (railChrome) {
      resolvedRailControls = (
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
      );
    } else {
      resolvedRailControls = undefined;
    }

    if (showShortcutsHelp) {
      resolvedShortcuts = <KeyboardShortcutsHelp onClose={onCloseShortcuts} />;
    } else {
      resolvedShortcuts = undefined;
    }

    if (find.isOpen) {
      resolvedFindBar = <TableFindBar {...find.barProps} />;
    } else {
      resolvedFindBar = undefined;
    }

    if (body) {
      content = undefined;
    } else {
      content = (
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
              {rows.length > 0 && (
                <span className="table-footer-segment">
                  <kbd>&uarr;</kbd> <kbd>&darr;</kbd> to browse
                </span>
              )}
              {Boolean(columnPan.columnPanAvailable) && (
                <span className="table-footer-segment">
                  <kbd>&larr;</kbd> <kbd>&rarr;</kbd> to pan
                </span>
              )}
              {Boolean(showToolbarShortcuts) && (
                <span className="table-footer-segment">
                  <kbd>?</kbd> shortcuts
                </span>
              )}
            </span>
          </span>
        </div>
      );
    }
    return (
      <>
        <TableCard
          cardClassName={cardClassName}
          chipsOwnLine={chipLayout.ownLine}
          focusAnchorRef={focusAnchorRef}
          onDragOver={onDragOver}
          railActions={resolvedRailActions}
          railActionsRef={railActionsRef}
          railControls={resolvedRailControls}
          shellRef={shellRef}
          shortcuts={resolvedShortcuts}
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
                dragStateRef={
                  surface.dragStateRef as unknown as RefObject<DragState>
                }
                emptyContent={emptyRow}
                emptyView={emptyView}
                findBar={resolvedFindBar}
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
                onScroll={() =>
                  columnPan.syncColumnScroll(
                    cursor.scrollRef.current ?? undefined,
                  )
                }
                onVisibleChange={table.setVScrollVisible}
                reorderRail={surface.reorderRail}
                rowCount={rows.length}
                rowElementFor={(noteId: number) =>
                  (cursor.rowElementMapRef.current.get(noteId) as
                    | HTMLTableRowElement
                    | undefined) ?? undefined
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
        {content}
      </>
    );
  }
};

export type NotesTableController = ReturnType<typeof useNotesTable>;

interface TableSurfaceView {
  allVisibleSelected: boolean;
  ariaBusy: boolean;
  canMove: boolean;
  canReorder: boolean;
  dragStateRef: RefObject<unknown>;
  loading: boolean;
  onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: DropPlacement,
  ) => void | Promise<void>;
  reorderRail: boolean;
  selectAllRef?: Ref<HTMLInputElement>;
  selectedIdSet: { has: (noteId: number) => boolean };
  sortDirection: SortDirection;
  sortKey: string | undefined;
  toggleAllVisible: () => void;
  toggleSort: (key: string) => void;
}

interface FilterBarController {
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
  lastVisibleDataColumnKey: string | undefined;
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
