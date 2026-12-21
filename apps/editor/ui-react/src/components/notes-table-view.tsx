import {
  type ComponentRef,
  type DragEventHandler,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import KeyboardShortcutsHelp from "./keyboard-shortcuts-help";
import TableCard from "./table-card";
import TableFilterBar from "./table-filter-bar";
import TableFindBar from "./table-find-bar";
import TableOverflowMenu from "./table-overflow-menu";
import TableSurface from "./table-surface";
import type TableViewTypes from "../types/table-view";
import columnPickerModule from "./column-picker";
import tableFilterChipsModule from "../lib/table-filter-chips";
import type useNotesTable from "../lib/use-notes-table";

// The one notes table view: the card, its rail, the find bar, the virtualized
// Surface and the footer. Both the Table screen and the All notes screen
// Render this; they differ only in the controller data, the chrome above the
// Card, and the status they report.
const { computeFilterChipBudget, filterChipUnits } = tableFilterChipsModule,
  { ColumnPicker } = columnPickerModule,
  rowHeightEstimate = 45,
  tableGutterWidth = 14,
  // The rail's controls stop trying to keep their words below this card width
  // And slide into the one overflow menu. It mirrors the stylesheet's
  // `@container table-shell (max-width: 959px)` check, the same content box, so
  // The menu mounts exactly when the standalone view controls hide.
  compactRailWidth = 959,
  defaultResetTitle = "Clears filters, sort and selection — keeps your columns",
  emptyTableRow = function emptyTableRow(
    emptyView: boolean | undefined,
    emptyContent: ReactNode,
    totalColumnCount: number,
  ): ReactNode {
    if (!emptyView) {
      return undefined;
    }
    return (
      <tr className="table-empty-row">
        <td className="table-empty-cell" colSpan={totalColumnCount}>
          <div className="table-empty-frame">{emptyContent}</div>
        </td>
      </tr>
    );
  },
  resolveChipLayout = function resolveChipLayout(
    conditions: DomainTypes.FilterCondition[],
    railWidth: number | undefined,
    railActionsWidth: number | undefined,
  ): ChipLayoutData {
    const chipUnits = filterChipUnits(conditions),
      chipLayout = computeFilterChipBudget({
        actionsWidth: railActionsWidth,
        railWidth,
        units: chipUnits,
      });
    return { chipLayout, chipUnits };
  },
  FindTableIcon = function FindTableIcon() {
    return (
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
    );
  },
  ResetTableIcon = function ResetTableIcon() {
    return (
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
    );
  },
  railActionsFor = function railActionsFor(
    props: NotesTableViewProps,
    extras: TableViewExtras,
  ): ReactNode {
    if (!extras.railChrome) {
      return undefined;
    }
    return (
      <>
        {props.railStart}
        <button
          aria-label="Find in this view"
          className="button table-find-toggle"
          data-shortcut="Ctrl+F"
          onClick={props.table.find.open}
          title="Find in this view (Ctrl/Cmd+F)"
          type="button"
        >
          <FindTableIcon />
          <span className="table-find-toggle-label">Find</span>
        </button>
        {Boolean(props.canResetView) && (
          <button
            aria-label="Reset view"
            className="button table-reset-toggle"
            onClick={props.onResetView}
            title={props.resetTitle ?? defaultResetTitle}
            type="button"
          >
            <ResetTableIcon />
            <span className="table-rail-button-label">Reset view</span>
          </button>
        )}
        <ColumnPicker
          columns={props.hideableColumns}
          disabledColumnKey={props.lastVisibleDataColumnKey}
          onToggle={props.onToggleColumn}
          visibleColumnKeys={props.visibleColumnKeys}
        />
        {Boolean(extras.compactRail) && (
          <TableOverflowMenu
            canResetView={props.canResetView ?? false}
            columns={props.hideableColumns}
            disabledColumnKey={props.lastVisibleDataColumnKey}
            onResetView={props.onResetView}
            onToggleColumn={props.onToggleColumn}
            resetTitle={props.resetTitle ?? defaultResetTitle}
            visibleColumnKeys={props.visibleColumnKeys}
          />
        )}
      </>
    );
  },
  railControlsFor = function railControlsFor(
    props: NotesTableViewProps,
    extras: TableViewExtras,
  ): ReactNode {
    if (!extras.railChrome) {
      return undefined;
    }
    const { filterBar, rows } = props,
      { cursor } = props.table;
    return (
      <TableFilterBar
        availableWidth={extras.chipLayout.availableWidth}
        chipUnits={extras.chipUnits}
        conditions={filterBar.conditions}
        defaultField={filterBar.defaultField}
        hasRows={filterBar.hasRows ?? rows.length > 0}
        onConditionsChange={filterBar.onConditionsChange}
        onFirstRow={filterBar.onFirstRow ?? cursor.focusFirstRow}
        ref={props.filterBarRef}
        searchColumns={filterBar.searchColumns}
        tagNames={filterBar.tagNames}
      />
    );
  },
  shortcutsFor = function shortcutsFor(props: NotesTableViewProps): ReactNode {
    if (props.showShortcutsHelp) {
      return <KeyboardShortcutsHelp onClose={props.onCloseShortcuts} />;
    }
    return undefined;
  },
  findBarFor = function findBarFor(props: NotesTableViewProps): ReactNode {
    if (props.table.find.isOpen) {
      return <TableFindBar {...props.table.find.barProps} />;
    }
    return undefined;
  },
  TableFooterKeys = function TableFooterKeys({
    hint,
    showPanKeys,
    showRowKeys,
    showToolbarShortcuts,
  }: {
    hint: ReactNode;
    showPanKeys: boolean;
    showRowKeys: boolean;
    showToolbarShortcuts: boolean;
  }) {
    return (
      <span className="table-footer-keys">
        {hint}
        {Boolean(showRowKeys) && (
          <span className="table-footer-segment">
            <kbd>&uarr;</kbd> <kbd>&darr;</kbd> to browse
          </span>
        )}
        {Boolean(showPanKeys) && (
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
    );
  },
  footerContentFor = function footerContentFor(
    props: NotesTableViewProps,
  ): ReactNode {
    if (props.body) {
      return undefined;
    }
    const { rows } = props;
    return (
      <div className="table-footer-hint">
        {props.footerAnnouncer}
        <span
          aria-atomic="true"
          aria-live="polite"
          className="table-footer-summary"
        >
          {props.footerSummary}
        </span>
        <span className="table-footer-right">
          {props.footerStatus}
          <TableFooterKeys
            hint={props.footerHint}
            showPanKeys={Boolean(props.table.columnPan.columnPanAvailable)}
            showRowKeys={rows.length > 0}
            showToolbarShortcuts={props.showToolbarShortcuts ?? true}
          />
        </span>
      </div>
    );
  },
  NotesTableSurface = function NotesTableSurface({
    props,
    table,
  }: {
    props: NotesTableViewProps;
    table: NotesTableController;
  }) {
    const { cursor, find } = table;
    return (
      <>
        <TableSurface
          activeNoteId={cursor.activeNoteId}
          allVisibleSelected={props.surface.allVisibleSelected}
          ariaBusy={props.surface.ariaBusy}
          ariaLabel={props.ariaLabel}
          bottomSpacerHeight={cursor.bottomSpacerHeight}
          bulkBarOpen={Boolean(props.bulkBar)}
          canMove={props.surface.canMove}
          canReorder={props.surface.canReorder}
          columnWidths={table.columnWidths}
          columns={props.columns}
          dragStateRef={
            props.surface
              .dragStateRef as unknown as RefObject<TableViewTypes.DragState>
          }
          emptyContent={emptyTableRow(
            props.emptyView,
            props.emptyContent,
            table.totalColumnCount,
          )}
          emptyView={props.emptyView ?? false}
          findBar={findBarFor(props)}
          findCurrentNoteId={find.currentMatchId}
          findMarksByNoteId={find.marksByNoteId}
          gutterWidth={tableGutterWidth}
          handlers={props.handlers}
          loading={props.surface.loading}
          notes={props.rows}
          onFirstRow={cursor.focusFirstRow}
          onLastRow={cursor.focusLastRow}
          onPage={cursor.pageRows}
          onReorder={props.surface.onReorder}
          onScroll={() =>
            table.columnPan.syncColumnScroll(
              cursor.scrollRef.current ?? undefined,
            )
          }
          onVisibleChange={table.setVScrollVisible}
          reorderRail={props.surface.reorderRail}
          rowCount={props.rows.length}
          rowElementFor={(noteId: number) =>
            (cursor.rowElementMapRef.current.get(noteId) as
              | HTMLTableRowElement
              | undefined) ?? undefined
          }
          rowHeight={rowHeightEstimate}
          rowModelsByNoteId={table.rowModelsByNoteId}
          scrollHandlers={table.columnPan.scrollHandlers}
          scrollRef={cursor.scrollRef}
          selectAllRef={props.surface.selectAllRef}
          selectedIdSet={props.surface.selectedIdSet}
          showGutter={table.vScrollVisible}
          sortDirection={props.surface.sortDirection}
          sortKey={props.surface.sortKey}
          tableCellAttributes={table.tableCellAttributes}
          toggleAllVisible={props.surface.toggleAllVisible}
          toggleSort={props.surface.toggleSort}
          topSpacerHeight={cursor.topSpacerHeight}
          totalColumnCount={table.totalColumnCount}
          virtualRows={cursor.virtualRows}
        />
        {props.bulkBar}
      </>
    );
  },
  NotesTableView = function NotesTableView(props: NotesTableViewProps) {
    const { body, showToolbar, table } = props,
      railWidth = table.tableWidth ?? undefined,
      compactRail = railWidth != undefined && railWidth <= compactRailWidth,
      // The rail's chrome (field, find, controls) belongs to a loaded table; the
      // Loading and failed states put their own body in the card instead.
      railChrome = (showToolbar ?? true) && !body,
      // The trailing cluster's own width decides whether the chips can share the
      // Field's line or have to take one of their own. It changes with the
      // Container query (words, icons, the one menu), so it is measured.
      railActionsRef = useRef<HTMLDivElement | null>(null),
      [railActionsWidth, setRailActionsWidth] = useState<number | undefined>(
        undefined,
      );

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
      const { chipLayout, chipUnits } = resolveChipLayout(
          props.filterBar.conditions,
          railWidth,
          railActionsWidth,
        ),
        extras: TableViewExtras = {
          chipLayout,
          chipUnits,
          compactRail,
          railChrome,
        };
      return (
        <>
          <TableCard
            cardClassName={props.cardClassName ?? ""}
            chipsOwnLine={extras.chipLayout.ownLine}
            focusAnchorRef={props.focusAnchorRef}
            onDragOver={props.onDragOver}
            railActions={railActionsFor(props, extras)}
            railActionsRef={railActionsRef}
            railControls={railControlsFor(props, extras)}
            shellRef={props.shellRef}
            shortcuts={shortcutsFor(props)}
          >
            {props.body ?? <NotesTableSurface props={props} table={table} />}
          </TableCard>
          {footerContentFor(props)}
        </>
      );
    }
  };

type NotesTableController = ReturnType<typeof useNotesTable>;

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
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  reorderRail: boolean;
  selectAllRef?: Ref<HTMLInputElement>;
  selectedIdSet: { has: (noteId: number) => boolean };
  sortDirection: DomainTypes.SortDirection;
  sortKey: string | undefined;
  toggleAllVisible: () => void;
  toggleSort: (key: string) => void;
}

interface FilterBarController {
  conditions: DomainTypes.FilterCondition[];
  defaultField?: DomainTypes.FilterField;
  hasRows?: boolean;
  onConditionsChange: (updater: TableViewTypes.ConditionsUpdater) => void;
  onFirstRow?: () => void;
  searchColumns: DomainTypes.TableColumn[];
  tagNames: string[];
}

interface ChipLayoutData {
  chipLayout: ReturnType<typeof computeFilterChipBudget>;
  chipUnits: ReturnType<typeof filterChipUnits>;
}

interface TableViewExtras extends ChipLayoutData {
  compactRail: boolean;
  railChrome: boolean;
}

interface NotesTableViewProps {
  ariaLabel?: string;
  body?: ReactNode;
  bulkBar?: ReactNode;
  canResetView?: boolean;
  cardClassName?: string;
  columns: DomainTypes.TableColumn[];
  emptyContent: ReactNode;
  emptyView?: boolean;
  filterBar: FilterBarController;
  filterBarRef?: Ref<ComponentRef<typeof TableFilterBar>>;
  focusAnchorRef?: Ref<HTMLElement>;
  footerAnnouncer?: ReactNode;
  footerHint?: ReactNode;
  footerStatus?: ReactNode;
  footerSummary?: ReactNode;
  handlers: TableViewTypes.RowHandlers;
  hideableColumns: DomainTypes.TableColumn[];
  lastVisibleDataColumnKey: string | undefined;
  onCloseShortcuts: () => void;
  onDragOver?: DragEventHandler<HTMLDivElement>;
  onResetView?: () => void;
  onToggleColumn: (key: string) => void;
  railStart?: ReactNode;
  resetTitle?: string;
  rows: DomainTypes.Note[];
  shellRef?: Ref<HTMLDivElement>;
  showShortcutsHelp?: boolean;
  showToolbar?: boolean;
  showToolbarShortcuts?: boolean;
  surface: TableSurfaceView;
  table: NotesTableController;
  visibleColumnKeys: string[];
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { NotesTableController };

export default NotesTableView;
