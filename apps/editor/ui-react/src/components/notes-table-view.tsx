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
      return;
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
    properties: NotesTableViewProperties,
    extras: TableViewExtras,
  ): ReactNode {
    if (!extras.railChrome) {
      return;
    }
    return (
      <>
        {properties.railStart}
        <button
          aria-label="Find in this view"
          className="button table-find-toggle"
          data-shortcut="Ctrl+F"
          onClick={properties.table.find.open}
          title="Find in this view (Ctrl/Cmd+F)"
          type="button"
        >
          <FindTableIcon />
          <span className="table-find-toggle-label">Find</span>
        </button>
        {Boolean(properties.canResetView) && (
          <button
            aria-label="Reset view"
            className="button table-reset-toggle"
            onClick={properties.onResetView}
            title={properties.resetTitle ?? defaultResetTitle}
            type="button"
          >
            <ResetTableIcon />
            <span className="table-rail-button-label">Reset view</span>
          </button>
        )}
        <ColumnPicker
          columns={properties.hideableColumns}
          disabledColumnKey={properties.lastVisibleDataColumnKey}
          onToggle={properties.onToggleColumn}
          visibleColumnKeys={properties.visibleColumnKeys}
        />
        {Boolean(extras.compactRail) && (
          <TableOverflowMenu
            canResetView={properties.canResetView ?? false}
            columns={properties.hideableColumns}
            disabledColumnKey={properties.lastVisibleDataColumnKey}
            onResetView={properties.onResetView}
            onToggleColumn={properties.onToggleColumn}
            resetTitle={properties.resetTitle ?? defaultResetTitle}
            visibleColumnKeys={properties.visibleColumnKeys}
          />
        )}
      </>
    );
  },
  railControlsFor = function railControlsFor(
    properties: NotesTableViewProperties,
    extras: TableViewExtras,
  ): ReactNode {
    if (!extras.railChrome) {
      return;
    }
    const { filterBar, rows } = properties,
      { cursor } = properties.table;
    return (
      <TableFilterBar
        availableWidth={extras.chipLayout.availableWidth}
        chipUnits={extras.chipUnits}
        conditions={filterBar.conditions}
        defaultField={filterBar.defaultField}
        hasRows={filterBar.hasRows ?? rows.length > 0}
        onConditionsChange={filterBar.onConditionsChange}
        onFirstRow={filterBar.onFirstRow ?? cursor.focusFirstRow}
        ref={properties.filterBarRef}
        searchColumns={filterBar.searchColumns}
        tagNames={filterBar.tagNames}
      />
    );
  },
  shortcutsFor = function shortcutsFor(
    properties: NotesTableViewProperties,
  ): ReactNode {
    if (properties.showShortcutsHelp) {
      return <KeyboardShortcutsHelp onClose={properties.onCloseShortcuts} />;
    }
    return;
  },
  findBarFor = function findBarFor(
    properties: NotesTableViewProperties,
  ): ReactNode {
    if (properties.table.find.isOpen) {
      return <TableFindBar {...properties.table.find.barProps} />;
    }
    return;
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
    properties: NotesTableViewProperties,
  ): ReactNode {
    if (properties.body) {
      return;
    }
    const { rows } = properties;
    return (
      <div className="table-footer-hint">
        {properties.footerAnnouncer}
        <span
          aria-atomic="true"
          aria-live="polite"
          className="table-footer-summary"
        >
          {properties.footerSummary}
        </span>
        <span className="table-footer-right">
          {properties.footerStatus}
          <TableFooterKeys
            hint={properties.footerHint}
            showPanKeys={Boolean(properties.table.columnPan.columnPanAvailable)}
            showRowKeys={rows.length > 0}
            showToolbarShortcuts={properties.showToolbarShortcuts ?? true}
          />
        </span>
      </div>
    );
  },
  NotesTableSurface = function NotesTableSurface({
    props,
    table,
  }: {
    props: NotesTableViewProperties;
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
          onScroll={() => {
            const returnValue = table.columnPan.syncColumnScroll(
              cursor.scrollRef.current ?? undefined,
            );
            return returnValue;
          }}
          onVisibleChange={table.setVScrollVisible}
          reorderRail={props.surface.reorderRail}
          rowCount={props.rows.length}
          rowElementFor={(noteId: number) => {
            const returnValue =
              (cursor.rowElementMapRef.current.get(noteId) as
                | HTMLTableRowElement
                | undefined) ?? undefined;
            return returnValue;
          }}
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
  NotesTableView = function NotesTableView(
    properties: NotesTableViewProperties,
  ) {
    const { body, showToolbar, table } = properties,
      railWidth = table.tableWidth ?? undefined,
      isCompactRail = railWidth != undefined && railWidth <= compactRailWidth,
      // The rail's chrome (field, find, controls) belongs to a loaded table; the
      // Loading and failed states put their own body in the card instead.
      railChrome = (showToolbar ?? true) && !body,
      // The trailing cluster's own width decides whether the chips can share the
      // Field's line or have to take one of their own. It changes with the
      // Container query (words, icons, the one menu), so it is measured.
      railActionsReference = useRef<HTMLDivElement | null>(null),
      [railActionsWidth, setRailActionsWidth] = useState<number | undefined>();

    useEffect(() => {
      const node = railActionsReference.current;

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
          properties.filterBar.conditions,
          railWidth,
          railActionsWidth,
        ),
        extras: TableViewExtras = {
          chipLayout,
          chipUnits,
          compactRail: isCompactRail,
          railChrome,
        };
      return (
        <>
          <TableCard
            cardClassName={properties.cardClassName ?? ""}
            chipsOwnLine={extras.chipLayout.ownLine}
            focusAnchorRef={properties.focusAnchorRef}
            onDragOver={properties.onDragOver}
            railActions={railActionsFor(properties, extras)}
            railActionsRef={railActionsReference}
            railControls={railControlsFor(properties, extras)}
            shellRef={properties.shellRef}
            shortcuts={shortcutsFor(properties)}
          >
            {properties.body ?? (
              <NotesTableSurface props={properties} table={table} />
            )}
          </TableCard>
          {footerContentFor(properties)}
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

interface NotesTableViewProperties {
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
