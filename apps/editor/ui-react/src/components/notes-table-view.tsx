import {
  type ComponentRef,
  type DragEventHandler,
  type JSX,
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
    emptyContent: LockedReactNode,
    totalColumnCount: number,
  ): JSX.Element | undefined {
    if (emptyView !== true) {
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
    conditions: readonly DomainTypes.FilterCondition[],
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
  FindTableIcon = function FindTableIcon(): JSX.Element {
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
  ResetTableIcon = function ResetTableIcon(): JSX.Element {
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
    properties: LockNode<NotesTableViewProperties>,
    extras: LockNode<TableViewExtras>,
  ): JSX.Element | undefined {
    if (!extras.railChrome) {
      return undefined;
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
        {extras.compactRail && (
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
    properties: LockNode<NotesTableViewProperties>,
    extras: LockNode<TableViewExtras>,
  ): JSX.Element | undefined {
    if (!extras.railChrome) {
      return undefined;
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
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element | undefined {
    if (properties.showShortcutsHelp === true) {
      return <KeyboardShortcutsHelp onClose={properties.onCloseShortcuts} />;
    }
    return undefined;
  },
  findBarFor = function findBarFor(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element | undefined {
    if (properties.table.find.isOpen) {
      return <TableFindBar {...properties.table.find.barProps} />;
    }
    return undefined;
  },
  TableFooterKeys = function TableFooterKeys({
    hint,
    showPanKeys,
    showRowKeys,
    showToolbarShortcuts,
  }: {
    readonly hint: LockedReactNode;
    readonly showPanKeys: boolean;
    readonly showRowKeys: boolean;
    readonly showToolbarShortcuts: boolean;
  }): JSX.Element {
    return (
      <span className="table-footer-keys">
        {hint}
        {showRowKeys && (
          <span className="table-footer-segment">
            <kbd>&uarr;</kbd> <kbd>&darr;</kbd> to browse
          </span>
        )}
        {showPanKeys && (
          <span className="table-footer-segment">
            <kbd>&larr;</kbd> <kbd>&rarr;</kbd> to pan
          </span>
        )}
        {showToolbarShortcuts && (
          <span className="table-footer-segment">
            <kbd>?</kbd> shortcuts
          </span>
        )}
      </span>
    );
  },
  footerContentFor = function footerContentFor(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element | undefined {
    if (properties.body != undefined) {
      return undefined;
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
            showPanKeys={properties.table.columnPan.columnPanAvailable}
            showRowKeys={rows.length > 0}
            showToolbarShortcuts={properties.showToolbarShortcuts ?? true}
          />
        </span>
      </div>
    );
  },
  isLockedHTMLTableRowElement = function isLockedHTMLTableRowElement(
    element: LockedHTMLElement | undefined,
  ): element is LockedHTMLTableRowElement {
    return element instanceof HTMLTableRowElement;
  },
  NotesTableSurface = function NotesTableSurface({
    props,
    table,
  }: {
    readonly props: LockNode<NotesTableViewProperties>;
    readonly table: LockNode<NotesTableViewTable>;
  }): JSX.Element {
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
          dragStateRef={props.surface.dragStateRef}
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
          onPage={(direction: number) => {
            cursor.pageRows(direction);
          }}
          onReorder={props.surface.onReorder}
          onScroll={() => {
            table.columnPan.syncColumnScroll(
              cursor.scrollRef.current ?? undefined,
            );
          }}
          onVisibleChange={table.setVScrollVisible}
          reorderRail={props.surface.reorderRail}
          rowCount={props.rows.length}
          rowElementFor={(
            noteId: number,
          ): LockedHTMLTableRowElement | undefined => {
            const element = cursor.rowElementMapRef.current.get(noteId);
            if (isLockedHTMLTableRowElement(element)) {
              return element;
            }
            return undefined;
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
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element {
    const { body, showToolbar, table } = properties,
      railWidth = table.tableWidth ?? undefined,
      isCompactRail = railWidth != undefined && railWidth <= compactRailWidth,
      // The rail's chrome (field, find, controls) belongs to a loaded table; the
      // Loading and failed states put their own body in the card instead.
      railChrome = (showToolbar ?? true) && body == undefined,
      // The trailing cluster's own width decides whether the chips can share the
      // Field's line or have to take one of their own. It changes with the
      // Container query (words, icons, the one menu), so it is measured.
      railActionsReference = useRef<HTMLDivElement | null>(null),
      [railActionsWidth, setRailActionsWidth] = useState<number | undefined>();

    useEffect(() => {
      const node = railActionsReference.current;

      if (!node || typeof ResizeObserver === "undefined") {
        return (): void => {};
      }

      {
        const measure = (): void => {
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
          return (): void => {
            observer.disconnect();
          };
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

interface NotesTableViewTable {
  readonly columnPan: {
    readonly columnPanAvailable: boolean;
    readonly scrollHandlers: {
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
    };
    readonly syncColumnScroll: (
      scroller: LockedHTMLDivElement | undefined,
    ) => boolean;
  };
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly cursor: {
    readonly activeNoteId: number | undefined;
    readonly bottomSpacerHeight: number;
    readonly focusFirstRow: () => void;
    readonly focusLastRow: () => void;
    readonly pageRows: (direction: number) => number | undefined;
    readonly rowElementMapRef: {
      readonly current: ReadonlyMap<number, LockedHTMLElement>;
    };
    readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
    readonly topSpacerHeight: number;
    readonly virtualRows: readonly { readonly index: number }[];
  };
  readonly find: {
    readonly barProps: {
      readonly canSearchAll: boolean;
      readonly currentIndex: number;
      readonly filtersActive: boolean;
      readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
      readonly matchCount: number;
      readonly onClose: () => void;
      readonly onQueryChange: (query: string) => void;
      readonly onSearchAll: () => void;
      readonly onStep: (direction: number) => void;
      readonly pending: boolean;
      readonly query: string;
    };
    readonly currentMatchId: number | undefined;
    readonly isOpen: boolean;
    readonly marksByNoteId: {
      readonly get: (
        noteId: number,
      ) => Readonly<Record<string, readonly string[]>> | undefined;
    };
    readonly open: () => void;
  };
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  readonly setVScrollVisible: (isVisible: boolean) => void;
  readonly tableCellAttributes: (
    column: DomainTypes.TableColumn,
  ) => TableViewTypes.StickyCellAttributes;
  readonly tableWidth: number | undefined;
  readonly totalColumnCount: number;
  readonly vScrollVisible: boolean;
}

interface TableSurfaceView {
  readonly allVisibleSelected: boolean;
  readonly ariaBusy: boolean;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly loading: boolean;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly reorderRail: boolean;
  readonly selectAllRef?: LockedReference<LockedHTMLInputElement>;
  readonly selectedIdSet: { readonly has: (noteId: number) => boolean };
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
}

interface FilterBarController {
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly defaultField?: DomainTypes.FilterField;
  readonly hasRows?: boolean;
  readonly onConditionsChange: (
    updater: TableViewTypes.ConditionsUpdater,
  ) => void;
  readonly onFirstRow?: () => void;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly tagNames: readonly string[];
}

interface ChipLayoutData {
  readonly chipLayout: {
    readonly availableWidth: number | undefined;
    readonly ownLine: boolean;
  };
  readonly chipUnits: readonly {
    readonly condition: DomainTypes.FilterCondition;
    readonly field: DomainTypes.FilterField;
    readonly groupIndex: number;
    readonly index: number;
    readonly label: string;
  }[];
}

interface TableViewExtras extends ChipLayoutData {
  readonly compactRail: boolean;
  readonly railChrome: boolean;
}

interface NotesTableViewProperties {
  readonly ariaLabel?: string;
  readonly body?: LockedReactNode;
  readonly bulkBar?: LockedReactNode;
  readonly canResetView?: boolean;
  readonly cardClassName?: string;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly emptyContent: LockedReactNode;
  readonly emptyView?: boolean;
  readonly filterBar: FilterBarController;
  readonly filterBarRef?: LockedReference<ComponentRef<typeof TableFilterBar>>;
  readonly focusAnchorRef?: LockedReference<LockedHTMLElement>;
  readonly footerAnnouncer?: LockedReactNode;
  readonly footerHint?: LockedReactNode;
  readonly footerStatus?: LockedReactNode;
  readonly footerSummary?: LockedReactNode;
  readonly handlers: TableViewTypes.RowHandlers;
  readonly hideableColumns: readonly DomainTypes.TableColumn[];
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly onCloseShortcuts: () => void;
  readonly onDragOver?: DragEventHandler<LockedHTMLDivElement>;
  readonly onResetView?: () => void;
  readonly onToggleColumn: (key: string) => void;
  readonly railStart?: LockedReactNode;
  readonly resetTitle?: string;
  readonly rows: readonly DomainTypes.Note[];
  readonly shellRef?: LockedReference<LockedHTMLDivElement>;
  readonly showShortcutsHelp?: boolean;
  readonly showToolbar?: boolean;
  readonly showToolbarShortcuts?: boolean;
  readonly surface: TableSurfaceView;
  readonly table: LockNode<NotesTableViewTable>;
  readonly visibleColumnKeys: readonly string[];
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { NotesTableController };

export default NotesTableView;
