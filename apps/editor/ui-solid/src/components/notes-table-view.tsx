/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/one-var, typescript/prefer-readonly-parameter-types -- Shared table view assembles card, rail, filter find bars, surface and footer with grouped locals. */
import {
  Show,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
  untrack,
} from "solid-js";
import TableFilterBar, { type TableFilterBarHandle } from "./table-filter-bar";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import KeyboardShortcutsHelp from "./keyboard-shortcuts-help";
import TableCard from "./table-card";
import TableFindBar from "./table-find-bar";
import TableOverflowMenu from "./table-overflow-menu";
import TableSurface from "./table-surface";
import type TableViewTypes from "../types/table-view";
import columnPickerModule from "./column-picker";
import decorativeSvgReference from "../lib/svg-a11y";
import domTypeGuards from "../lib/dom-guards";
import imagePreloadModule from "../lib/image-preload";
import tableFilterChipsModule from "../lib/table-filter-chips";
import tableSurfaceHelpersModule from "../lib/table-surface-helpers";
import tableThumbnailLookaheadModule from "../lib/table-thumbnail-lookahead";
import useTableDragScroll from "../lib/use-table-drag-scroll";

interface TableController {
  readonly columnPan: TableViewTypes.ColumnPan;
  readonly columnWidths: () => Readonly<Record<string, number>>;
  readonly cursor: TableViewTypes.TableCursor;
  readonly find: TableViewTypes.TableFindController;
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  readonly setVScrollVisible: (isVisible: boolean) => void;
  readonly tableCellAttributes: (
    column: DomainTypes.TableColumn,
  ) => TableViewTypes.StickyCellAttributes;
  readonly tableWidth: () => number | undefined;
  readonly totalColumnCount: () => number;
  readonly vScrollVisible: () => boolean;
}

interface NotesTableViewProperties {
  readonly ariaLabel?: string;
  readonly bulkBar?: JSX.Element;
  readonly canInsert?: boolean;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly canResetView: boolean;
  readonly cardClassName?: string;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly emptyContent: JSX.Element;
  readonly emptyView: boolean;
  readonly filterBarHandleRef: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly findBarRef?: { current?: TableFilterBarHandle };
  readonly focusAnchorRef: { current: LockedHTMLElement | null };
  readonly footerAnnouncer?: JSX.Element;
  readonly footerHint?: JSX.Element;
  readonly footerStatus?: JSX.Element;
  readonly footerSummary: JSX.Element;
  readonly handlers: TableViewTypes.RowHandlers;
  readonly hideableColumns: readonly DomainTypes.TableColumn[];
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly loading: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly onCloseShortcuts: () => void;
  readonly onConditionsChange: (
    updater: TableViewTypes.ConditionsUpdater,
  ) => void;
  readonly onFirstRow?: () => void;
  readonly onResetView?: () => void;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly onToggleColumn: (key: string) => void;
  readonly railStart?: JSX.Element;
  readonly reorderRail: boolean;
  readonly resetTitle?: string;
  readonly rowsPending: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly selectAllRef: { current: LockedHTMLInputElement | null };
  readonly selectedIdSet: ReadonlySet<number>;
  readonly shellRef: { current: LockedHTMLDivElement | null };
  readonly showShortcutsHelp: boolean;
  readonly showToolbar?: boolean;
  readonly showToolbarShortcuts?: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly table: TableController;
  readonly tagNames: readonly string[];
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
}

const { ColumnPicker } = columnPickerModule,
  { areAllRowsSelected } = tableSurfaceHelpersModule,
  COMPACT_RAIL_WIDTH = 959,
  THUMBNAIL_SCROLL_IDLE_MS = 100,
  DEFAULT_RESET_TITLE =
    "Clears filters, sort and selection — keeps your columns",
  FindIcon = function FindIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        height="15"
        ref={decorativeSvgReference}
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.9"
        viewBox="0 0 24 24"
        width="15"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    );
  },
  ResetIcon = function ResetIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        height="15"
        ref={decorativeSvgReference}
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="1.8"
        viewBox="0 0 24 24"
        width="15"
      >
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
      </svg>
    );
  },
  RailActionsSlot = function RailActionsSlot(properties: {
    readonly hasRailChrome: () => boolean;
    readonly isCompact: () => boolean;
    readonly railStart: JSX.Element;
    readonly view: NotesTableViewProperties;
  }): JSX.Element {
    return (
      <>
        {properties.railStart}
        <button
          aria-label="Find in this view"
          class="button table-find-toggle"
          data-shortcut="Ctrl+F"
          onClick={(): void => {
            properties.view.table.find.open();
          }}
          title="Find in this view (Ctrl/Cmd+F)"
          type="button"
        >
          <FindIcon />
          <span class="table-find-toggle-label">Find</span>
        </button>
        <Show when={properties.view.canResetView}>
          <button
            aria-label="Reset view"
            class="button table-reset-toggle"
            onClick={(): void => {
              properties.view.onResetView?.();
            }}
            title={properties.view.resetTitle ?? DEFAULT_RESET_TITLE}
            type="button"
          >
            <ResetIcon />
            <span class="table-rail-button-label">Reset view</span>
          </button>
        </Show>
        <ColumnPicker
          columns={properties.view.hideableColumns}
          disabledColumnKey={properties.view.lastVisibleDataColumnKey}
          onToggle={properties.view.onToggleColumn}
          visibleColumnKeys={properties.view.visibleColumnKeys}
        />
        <Show when={properties.isCompact()}>
          <TableOverflowMenu
            canResetView={properties.view.canResetView}
            columns={properties.view.hideableColumns}
            disabledColumnKey={properties.view.lastVisibleDataColumnKey}
            onResetView={properties.view.onResetView}
            onToggleColumn={properties.view.onToggleColumn}
            resetTitle={properties.view.resetTitle ?? DEFAULT_RESET_TITLE}
            visibleColumnKeys={properties.view.visibleColumnKeys}
          />
        </Show>
      </>
    );
  },
  RailControlsSlot = function RailControlsSlot(properties: {
    readonly chipBudget: () => { readonly availableWidth: number | undefined };
    readonly view: NotesTableViewProperties;
  }): JSX.Element {
    return (
      <TableFilterBar
        availableWidth={properties.chipBudget().availableWidth}
        conditions={properties.view.conditions}
        handleReference={properties.view.filterBarHandleRef}
        hasRows={properties.view.notes.length > 0}
        onConditionsChange={properties.view.onConditionsChange}
        onFirstRow={properties.view.onFirstRow}
        searchColumns={properties.view.searchColumns}
        tagNames={properties.view.tagNames}
      />
    );
  },
  TableFooterView = function TableFooterView(properties: {
    readonly view: NotesTableViewProperties;
  }): JSX.Element {
    return (
      <div class="table-footer-hint">
        {properties.view.footerAnnouncer}
        <span
          aria-atomic="true"
          aria-live="polite"
          class="table-footer-summary"
        >
          {properties.view.footerSummary}
        </span>
        <span class="table-footer-right">
          {properties.view.footerStatus}
          <span class="table-footer-keys">
            {properties.view.footerHint}
            <Show when={properties.view.notes.length > 0}>
              <span class="table-footer-segment">
                <kbd>↑</kbd> <kbd>↓</kbd> to browse
              </span>
            </Show>
            <Show when={properties.view.table.columnPan.columnPanAvailable()}>
              <span class="table-footer-segment">
                <kbd>←</kbd> <kbd>→</kbd> to pan
              </span>
            </Show>
            <Show when={properties.view.showToolbarShortcuts ?? true}>
              <span class="table-footer-segment">
                <kbd>?</kbd> shortcuts
              </span>
            </Show>
          </span>
        </span>
      </div>
    );
  },
  ShortcutsSlot = function ShortcutsSlot(properties: {
    readonly view: NotesTableViewProperties;
  }): JSX.Element {
    return (
      <Show when={properties.view.showShortcutsHelp}>
        <KeyboardShortcutsHelp onClose={properties.view.onCloseShortcuts} />
      </Show>
    );
  },
  FindBarSlot = function FindBarSlot(properties: {
    readonly view: NotesTableViewProperties;
  }): JSX.Element {
    return (
      <Show when={properties.view.table.find.isOpen()}>
        <TableFindBar {...properties.view.table.find.barProps()} />
      </Show>
    );
  },
  captureInitialScrollTop = function captureInitialScrollTop(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    onScrollTop: (scrollTop: number) => void,
  ): number | undefined {
    const scroller = scrollReference.current;
    if (scroller === null) {
      return undefined;
    }
    return requestAnimationFrame((): void => {
      onScrollTop(scroller.scrollTop);
    });
  },
  NotesTableView = function NotesTableView(
    properties: NotesTableViewProperties,
  ): JSX.Element {
    const thumbnailScroll = {
        direction: 1 as 1 | -1,
        lastAt: 0,
        lastScrollTop: undefined as number | undefined,
        timer: undefined as ReturnType<typeof setTimeout> | undefined,
      },
      bulkBar = untrack(() => properties.bulkBar),
      emptyContent = untrack(() => properties.emptyContent),
      railStart = untrack(() => properties.railStart),
      railActionsReference: {
        current: LockedHTMLDivElement | undefined;
      } = { current: undefined },
      [actionsWidth, setActionsWidth] = createSignal<number | undefined>(),
      [hasScrolled, setHasScrolled] = createSignal(false),
      [thumbnailsPaused, setThumbnailsPaused] = createSignal(false),
      hasRailChrome = function hasRailChrome(): boolean {
        return properties.showToolbar ?? true;
      },
      autoScrollTableShell = useTableDragScroll({
        dragStateRef: untrack(() => properties.dragStateRef),
        tableScrollRef: untrack(() => properties.table.cursor.scrollRef),
        tableShellRef: untrack(() => properties.shellRef),
      }),
      railWidth = (): number | undefined =>
        properties.table.tableWidth() ?? undefined,
      isCompact = (): boolean => {
        const width = railWidth();
        return width !== undefined && width <= COMPACT_RAIL_WIDTH;
      },
      chipUnits = createMemo(() =>
        tableFilterChipsModule.filterChipUnits(properties.conditions),
      ),
      chipBudgetMemo = function chipBudgetMemo(): {
        readonly availableWidth: number | undefined;
        readonly ownLine: boolean;
      } {
        return tableFilterChipsModule.computeFilterChipBudget({
          actionsWidth: actionsWidth(),
          railWidth: railWidth(),
          units: chipUnits(),
        });
      },
      chipBudget = createMemo(chipBudgetMemo),
      rowElementFor = function rowElementFor(
        noteId: number,
      ): LockedHTMLTableRowElement | undefined {
        const element =
          properties.table.cursor.rowElementMapRef.current.get(noteId);
        if (element instanceof HTMLTableRowElement) {
          return element;
        }
        return undefined;
      },
      railActionsSlot = function railActionsSlot(): JSX.Element | undefined {
        if (!hasRailChrome()) {
          return undefined;
        }
        return (
          <RailActionsSlot
            hasRailChrome={hasRailChrome}
            isCompact={isCompact}
            railStart={railStart}
            view={properties}
          />
        );
      },
      railControlsSlot = function railControlsSlot(): JSX.Element | undefined {
        if (!hasRailChrome()) {
          return undefined;
        }
        return <RailControlsSlot chipBudget={chipBudget} view={properties} />;
      },
      resumeThumbnailsWhenIdle = function resumeThumbnailsWhenIdle(): void {
        const remaining =
          THUMBNAIL_SCROLL_IDLE_MS - (Date.now() - thumbnailScroll.lastAt);
        if (remaining > 0) {
          thumbnailScroll.timer = setTimeout(
            resumeThumbnailsWhenIdle,
            remaining,
          );
          return;
        }
        thumbnailScroll.timer = undefined;
        setThumbnailsPaused(false);
      },
      pauseThumbnails = function pauseThumbnails(): void {
        const scroller = properties.table.cursor.scrollRef.current;
        if (scroller !== null) {
          const { scrollTop } = scroller,
            previousScrollTop = thumbnailScroll.lastScrollTop ?? scrollTop;
          thumbnailScroll.direction =
            tableThumbnailLookaheadModule.nextScrollDirection(
              previousScrollTop,
              scrollTop,
              thumbnailScroll.direction,
            );
          thumbnailScroll.lastScrollTop = scrollTop;
        }
        setHasScrolled(true);
        setThumbnailsPaused(true);
        thumbnailScroll.lastAt = Date.now();
        thumbnailScroll.timer ??= setTimeout(
          resumeThumbnailsWhenIdle,
          THUMBNAIL_SCROLL_IDLE_MS,
        );
      },
      lookaheadSources = createMemo((): readonly string[] => {
        if (!hasScrolled() || thumbnailsPaused()) {
          return [];
        }
        const rows = properties.table.cursor.virtualRows(),
          first = rows.at(0),
          last = rows.at(-1);
        if (first === undefined || last === undefined) {
          return [];
        }
        return tableThumbnailLookaheadModule.lookaheadThumbnailSources({
          direction: thumbnailScroll.direction,
          firstIndex: first.index,
          lastIndex: last.index,
          notes: properties.notes,
          rows: tableThumbnailLookaheadModule.THUMBNAIL_LOOKAHEAD_ROWS,
        });
      }),
      onScroll = function onScroll(): void {
        properties.table.columnPan.syncColumnScroll(
          properties.table.cursor.scrollRef.current ?? undefined,
        );
      };

    imagePreloadModule.useImagePreload(lookaheadSources, {
      cache: "thumbnail",
      priority: "low",
    });

    onCleanup((): void => {
      clearTimeout(thumbnailScroll.timer);
    });

    onSettled((): (() => void) | undefined => {
      const scrollFrame = captureInitialScrollTop(
          properties.table.cursor.scrollRef,
          (scrollTop): void => {
            thumbnailScroll.lastScrollTop ??= scrollTop;
          },
        ),
        cancelScrollFrame = function cancelScrollFrame(): void {
          if (scrollFrame !== undefined) {
            cancelAnimationFrame(scrollFrame);
          }
        },
        railNode = railActionsReference.current;
      if (railNode === undefined || typeof ResizeObserver === "undefined") {
        return cancelScrollFrame;
      }
      const measure = function measure(
          entries?: readonly ResizeObserverEntry[],
        ): void {
          const entry = entries?.at(0),
            next =
              entry?.borderBoxSize.at(0)?.inlineSize ??
              entry?.contentRect.width ??
              railNode.getBoundingClientRect().width;
          setActionsWidth((current) => {
            if (current === next) {
              return current;
            }
            return next;
          });
        },
        observer = new ResizeObserver(measure);
      observer.observe(domTypeGuards.requireElement(railNode));
      return (): void => {
        cancelScrollFrame();
        observer.disconnect();
      };
    });

    return (
      <>
        <TableCard
          cardClassName={properties.cardClassName}
          chipsOwnLine={chipBudget().ownLine}
          focusAnchorRef={properties.focusAnchorRef}
          onDragOver={autoScrollTableShell}
          railActions={railActionsSlot()}
          railActionsRef={railActionsReference}
          railControls={railControlsSlot()}
          shellRef={properties.shellRef}
          shortcuts={<ShortcutsSlot view={properties} />}
        >
          <TableSurface
            activeNoteId={properties.table.cursor.activeNoteId()}
            allVisibleSelected={areAllRowsSelected(
              properties.notes,
              properties.selectedIdSet,
            )}
            ariaBusy={properties.rowsPending}
            ariaLabel={properties.ariaLabel}
            bottomSpacerHeight={properties.table.cursor.bottomSpacerHeight()}
            bulkBarOpen={
              bulkBar !== undefined && properties.selectedIdSet.size > 0
            }
            canInsert={properties.canInsert}
            canMove={properties.canMove}
            canReorder={properties.canReorder}
            columnWidths={properties.table.columnWidths()}
            columns={properties.columns}
            dragStateRef={properties.dragStateRef}
            emptyContent={emptyContent}
            emptyView={properties.emptyView}
            findBar={<FindBarSlot view={properties} />}
            findCurrentNoteId={properties.table.find.currentMatchId()}
            findMarksByNoteId={properties.table.find.marksByNoteId()}
            gutterWidth={14}
            handlers={properties.handlers}
            loading={properties.loading}
            notes={properties.notes}
            onFirstRow={properties.table.cursor.focusFirstRow}
            onLastRow={properties.table.cursor.focusLastRow}
            onPage={function handlePage(direction: number): void {
              properties.table.cursor.pageRows(direction);
            }}
            onReorder={properties.onReorder}
            onScroll={onScroll}
            onScrollStart={pauseThumbnails}
            onVisibleChange={(visible): void => {
              properties.table.setVScrollVisible(visible);
            }}
            reorderRail={properties.reorderRail}
            rowCount={properties.notes.length}
            rowElementFor={rowElementFor}
            rowsReady={properties.table.tableWidth() !== undefined}
            rowHeight={45}
            rowModelsByNoteId={properties.table.rowModelsByNoteId}
            scrollHandlers={properties.table.columnPan.scrollHandlers}
            scrollRef={properties.table.cursor.scrollRef}
            selectAllRef={properties.selectAllRef}
            selectedIdSet={properties.selectedIdSet}
            showGutter={properties.table.vScrollVisible()}
            sortDirection={properties.sortDirection}
            sortKey={properties.sortKey}
            tableCellAttributes={properties.table.tableCellAttributes}
            thumbnailsPaused={thumbnailsPaused()}
            toggleAllVisible={properties.toggleAllVisible}
            toggleSort={properties.toggleSort}
            topSpacerHeight={properties.table.cursor.topSpacerHeight()}
            totalColumnCount={properties.table.totalColumnCount()}
            virtualRows={properties.table.cursor.virtualRows()}
          />
          {bulkBar}
        </TableCard>
        <TableFooterView view={properties} />
      </>
    );
  };

export default NotesTableView;
