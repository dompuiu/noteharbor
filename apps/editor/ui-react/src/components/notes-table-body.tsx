import CollectionHeading, {
  type CollectionHeadingProperties,
} from "./collection-heading";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type NotesTableBodyModels from "./notes-table-body-models";
import NotesTableBodyOverlays from "./notes-table-body-overlays";
import NotesTableView from "./notes-table-view";
import type TableViewTypes from "../types/table-view";
import type UiTypes from "../types/ui";
import collectTagNames from "../lib/tag-names";
import notesTableBodyPartsModule from "./notes-table-body-parts";
import tableColumnsModule from "../lib/table-columns";

type NotesTableBodyController = TableViewTypes.NotesTableViewTable;

interface TableModel {
  readonly allVisibleSelected: boolean;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly findStatus: LockedReactNode;
  readonly filterBarRef: LockedReferenceObject<{
    readonly focus: () => void;
    readonly reset: () => void;
  } | null>;
  readonly focusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly footerHint: LockedReactNode;
  readonly footerStatus: LockedReactNode;
  readonly hideableColumns: readonly DomainTypes.TableColumn[];
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly loading: boolean;
  readonly onCloseShortcuts: () => void;
  readonly onConditionsChange: (next: TableViewTypes.ConditionsUpdater) => void;
  readonly onDragOver: (event: LockedReactDragEvent<LockedHTMLElement>) => void;
  readonly onResetView: () => void;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number | undefined,
    placement: "before" | "after",
  ) => void | Promise<void>;
  readonly onToggleColumn: (key: string) => void;
  readonly railStart: LockedReactNode;
  readonly reorderAnnouncement: string;
  readonly reorderRail: boolean;
  readonly rows: readonly DomainTypes.Note[];
  readonly rowsCount: number;
  readonly rowsPending: boolean;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectedIdSet: Readonly<Set<number>>;
  readonly shellRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly showShortcutsHelp: boolean;
  readonly sortDirection: "asc" | "desc";
  readonly sortKey: string | undefined;
  readonly table: NotesTableBodyController;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
}

interface ContainerModel {
  readonly hasActiveFilters: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly isCollectionEditing: boolean;
  readonly isNewCollection: boolean;
  readonly loadError: string;
  readonly loading: boolean;
  readonly loadingCollections: boolean;
  readonly noCollections: boolean;
  readonly notesCount: number;
  readonly onClearFilters: () => void;
  readonly onCreateNote: () => void;
  readonly onRetryLoad: () => void;
}

interface NotesTableBodyProperties {
  readonly actionError: string;
  readonly bulk: NotesTableBodyModels["bulk"];
  readonly collectionsError: string;
  readonly container: ContainerModel;
  readonly handlers: TableViewTypes.RowHandlers;
  readonly heading: CollectionHeadingProperties;
  readonly inert: boolean;
  readonly localToastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
  readonly move: NotesTableBodyModels["move"] | undefined;
  readonly panels: NotesTableBodyModels["panels"];
  readonly showLocalToastHost: boolean;
  readonly table: TableModel;
}

// The screen's body under the overlays: the card's errors, the Move dialog,
// The bulk panels, the collection heading and the one table view. The screen
// Owns the state; this file owns the arrangement.
const { defaultSortKey } = tableColumnsModule,
  {
    renderBulkBar,
    renderEmptyContent,
    resolveCardClassName,
    resolveFooterSummary,
    resolveSortLabel,
    resolveSortWord,
    tableCardBodyFor,
  } = notesTableBodyPartsModule,
  NotesTableBody = function NotesTableBody({
    actionError,
    bulk,
    collectionsError,
    container,
    handlers,
    heading,
    inert,
    localToastRef,
    move,
    panels,
    showLocalToastHost,
    table,
  }: Readonly<NotesTableBodyProperties>): JSX.Element {
    const loadingNotes = container.loading || container.loadingCollections,
      cardBody = tableCardBodyFor(container, loadingNotes),
      cardClassName = resolveCardClassName(loadingNotes, container.loadError),
      tagNames = collectTagNames(container.notes),
      sortLabel = resolveSortLabel(table.sortKey),
      sortWord = resolveSortWord(table.sortDirection),
      isEmptyView = table.rowsCount === 0 && table.rows.length === 0,
      canResetView =
        container.hasActiveFilters ||
        table.sortKey !== defaultSortKey ||
        table.sortDirection !== "asc" ||
        table.selectedIdSet.size > 0,
      emptyContent = renderEmptyContent(table.rowsCount, container),
      resolvedBulkBar = renderBulkBar(bulk, panels),
      resolvedFooterSummary = resolveFooterSummary(container.notesCount);

    return (
      <div className="screen-body" inert={inert}>
        <NotesTableBodyOverlays
          actionError={actionError}
          collectionsError={collectionsError}
          localToastRef={localToastRef}
          move={move}
          panels={panels}
          showLocalToastHost={showLocalToastHost}
        />
        <CollectionHeading {...heading} />
        <NotesTableView
          body={cardBody}
          cardClassName={cardClassName}
          bulkBar={resolvedBulkBar}
          canResetView={canResetView}
          columns={table.columns}
          emptyContent={emptyContent}
          emptyView={isEmptyView}
          filterBar={{
            conditions: table.conditions,
            hasRows: table.rows.length > 0,
            onConditionsChange: table.onConditionsChange,
            searchColumns: table.searchColumns,
            tagNames,
          }}
          filterBarRef={table.filterBarRef}
          focusAnchorRef={table.focusAnchorRef}
          footerAnnouncer={
            <p
              aria-atomic="true"
              aria-live="polite"
              className="table-announcer"
            >
              {table.reorderAnnouncement}
            </p>
          }
          footerHint={table.footerHint}
          footerSummary={
            <>
              Showing {table.rows.length} of {container.notesCount}{" "}
              {resolvedFooterSummary} · sorted by {sortLabel} {sortWord}
              {table.findStatus}
              {table.selectedIdSet.size > 0 &&
                ` · ${table.selectedIdSet.size} selected`}
            </>
          }
          footerStatus={table.footerStatus}
          handlers={handlers}
          hideableColumns={table.hideableColumns}
          lastVisibleDataColumnKey={table.lastVisibleDataColumnKey}
          onCloseShortcuts={table.onCloseShortcuts}
          onDragOver={table.onDragOver}
          onResetView={table.onResetView}
          onToggleColumn={table.onToggleColumn}
          railStart={table.railStart}
          rows={table.rows}
          shellRef={table.shellRef}
          showShortcutsHelp={table.showShortcutsHelp}
          surface={{
            allVisibleSelected: table.allVisibleSelected,
            ariaBusy: table.rowsPending,
            canMove: table.canMove,
            canReorder: table.canReorder,
            dragStateRef: table.dragStateRef,
            loading: table.loading,
            onReorder: table.onReorder,
            reorderRail: table.reorderRail,
            selectAllRef: table.selectAllRef,
            selectedIdSet: table.selectedIdSet,
            sortDirection: table.sortDirection,
            sortKey: table.sortKey,
            toggleAllVisible: table.toggleAllVisible,
            toggleSort: table.toggleSort,
          }}
          table={table.table}
          visibleColumnKeys={table.visibleColumnKeys}
        />
      </div>
    );
  };

export default NotesTableBody;
