import CollectionHeading, {
  type CollectionHeadingProperties,
} from "./collection-heading";
import type { JSX, ReactNode } from "react";
import BulkOwnershipPanel from "./bulk-ownership-panel";
import BulkTagPanel from "./bulk-tag-panel";
import type DomainTypes from "../types/domain";
import MoveNotesDialog from "./move-notes-dialog";
import NotesTableView from "./notes-table-view";
import TableBulkBar from "./table-bulk-bar";
import TableEmptyContent from "./table-empty-content";
import type TableViewTypes from "../types/table-view";
import type UiTypes from "../types/ui";
import collectTagNames from "../lib/tag-names";
import tableColumnsModule from "../lib/table-columns";
import tableLoadBodiesModule from "./table-load-bodies";
import toastModule from "./toast";

interface BulkBarModel {
  readonly barRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly canMove: boolean;
  readonly canMoveSelectionDown: boolean;
  readonly canMoveSelectionUp: boolean;
  readonly canReorder: boolean;
  readonly onClear: () => void;
  readonly onDelete: (reportWorkStarted?: () => void) => void | Promise<void>;
  readonly onLeaveBackward: () => void;
  readonly onLeaveForward: () => void;
  readonly onMove: () => void;
  readonly onMoveSelectionDown: () => void;
  readonly onMoveSelectionUp: () => void;
  readonly onOwnership: () => void;
  readonly onTags: () => void;
  readonly ownershipOpen: boolean;
  readonly ownershipSaving: boolean;
  readonly reorderLoading: boolean;
  readonly selectedCount: number;
  readonly selectionContiguous: boolean;
  readonly tagsOpen: boolean;
  readonly tagsSaving: boolean;
}

interface MoveModel {
  readonly collections: readonly DomainTypes.Collection[];
  readonly currentCollectionId: number | undefined;
  readonly noteIds: readonly number[];
  readonly onClose: () => void;
  readonly onMoved: (destinationId: number, movedCount: number) => void;
  readonly onStayed: (
    message: LockedReactNode | undefined,
    movedIds?: readonly number[],
  ) => void;
}

interface PanelsModel {
  readonly bulkBarRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly ownershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly onApplyOwnership: (isOwned: boolean) => void | Promise<void>;
  readonly onApplyTags: (change: {
    readonly add: readonly string[];
    readonly remove: readonly string[];
  }) => void | Promise<void>;
  readonly onClearAllTags: (
    tagNames: readonly string[],
  ) => void | Promise<void>;
  readonly onCloseOwnership: () => void;
  readonly onCloseTags: () => void;
  readonly ownershipError: string;
  readonly ownershipOpen: boolean;
  readonly ownershipSaving: boolean;
  readonly selectedNotes: readonly DomainTypes.Note[];
  readonly tagVocabulary: readonly string[];
  readonly tagVocabularyError: string;
  readonly tagVocabularyLoading: boolean;
  readonly tagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly tagsError: string;
  readonly tagsOpen: boolean;
  readonly tagsSaving: boolean;
}

interface NotesTableBodyController {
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
      readonly current: Readonly<Map<number, LockedHTMLElement>>;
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
  readonly bulk: BulkBarModel;
  readonly collectionsError: string;
  readonly container: ContainerModel;
  readonly handlers: TableViewTypes.RowHandlers;
  readonly heading: CollectionHeadingProperties;
  readonly inert: boolean;
  readonly localToastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
  readonly move: MoveModel | undefined;
  readonly panels: PanelsModel;
  readonly showLocalToastHost: boolean;
  readonly table: TableModel;
}

// The card's own body: one card in every state, so the rail and the
// Collection's name stay mounted while the rows load or fail.
const { TableLoadErrorBody, TableLoadingBody } = tableLoadBodiesModule,
  { defaultSortKey, getTableColumn } = tableColumnsModule,
  { ToastHost } = toastModule,
  TableCardBody = function TableCardBody({
    container,
    loadingNotes,
  }: {
    readonly container: ContainerModel;
    readonly loadingNotes: boolean;
  }): JSX.Element | undefined {
    if (loadingNotes) {
      return (
        <TableLoadingBody detail="Reading the notes stored on this device." />
      );
    }

    if (!container.loadError) {
      return undefined;
    }

    return (
      <TableLoadErrorBody
        error={container.loadError}
        errorTitle="Couldn’t load this collection’s notes."
        onRetry={container.onRetryLoad}
      />
    );
  },
  // A loading or failed card puts its own body in place of the rows; a loaded
  // One leaves the slot empty so the rail and the table render normally.
  tableCardBodyFor = function tableCardBodyFor(
    container: ContainerModel,
    isLoadingNotes: boolean,
  ): JSX.Element | undefined {
    if (!isLoadingNotes && !container.loadError) {
      return undefined;
    }

    return (
      <TableCardBody container={container} loadingNotes={isLoadingNotes} />
    );
  },
  resolveCardClassName = function resolveCardClassName(
    isLoadingNotes: boolean,
    loadError: string,
  ): string {
    if (isLoadingNotes) {
      return "table-loading";
    }

    if (loadError) {
      return "table-load-error";
    }

    return "";
  },
  resolveSortLabel = function resolveSortLabel(
    sortKey: string | undefined,
  ): string {
    if (sortKey === undefined || sortKey === "") {
      return "#";
    }
    return getTableColumn(sortKey)?.label ?? "#";
  },
  resolveSortWord = function resolveSortWord(
    sortDirection: "asc" | "desc",
  ): string {
    if (sortDirection === "asc") {
      return "ascending";
    }

    return "descending";
  },
  renderEmptyContent = function renderEmptyContent(
    rowsCount: number,
    container: ContainerModel,
  ): ReactNode {
    // The empty view is the one body row the card still owns: it is not a note
    // And it only exists while the list is empty.
    if (rowsCount === 0) {
      return (
        <TableEmptyContent
          hasActiveFilters={container.hasActiveFilters}
          isCollectionEditing={container.isCollectionEditing}
          isNewCollection={container.isNewCollection}
          noCollections={container.noCollections}
          notesCount={container.notesCount}
          onClearFilters={container.onClearFilters}
          onCreateNote={container.onCreateNote}
        />
      );
    }

    return undefined;
  },
  renderBulkBar = function renderBulkBar(
    bulk: BulkBarModel,
    panels: PanelsModel,
  ): ReactNode {
    if (bulk.selectedCount) {
      return (
        <TableBulkBar
          barRef={bulk.barRef}
          canMove={bulk.canMove}
          canMoveSelectionDown={bulk.canMoveSelectionDown}
          canMoveSelectionUp={bulk.canMoveSelectionUp}
          canReorder={bulk.canReorder}
          onClear={bulk.onClear}
          onDelete={bulk.onDelete}
          onMove={bulk.onMove}
          onMoveSelectionDown={bulk.onMoveSelectionDown}
          onMoveSelectionUp={bulk.onMoveSelectionUp}
          onOwnership={bulk.onOwnership}
          onTags={bulk.onTags}
          onLeaveBackward={bulk.onLeaveBackward}
          onLeaveForward={bulk.onLeaveForward}
          ownershipButtonRef={panels.ownershipButtonRef}
          ownershipOpen={bulk.ownershipOpen}
          ownershipSaving={bulk.ownershipSaving}
          saving={bulk.reorderLoading}
          selectedCount={bulk.selectedCount}
          selectionContiguous={bulk.selectionContiguous}
          tagsButtonRef={panels.tagsButtonRef}
          tagsOpen={bulk.tagsOpen}
          tagsSaving={bulk.tagsSaving}
        />
      );
    }

    return undefined;
  },
  resolveFooterSummary = function resolveFooterSummary(
    notesCount: number,
  ): string {
    if (notesCount === 1) {
      return "note";
    }

    return "notes";
  },
  // The screen's body under the overlays: the card's errors, the Move dialog,
  // The bulk panels, the collection heading and the one table view. The screen
  // Owns the state; this file owns the arrangement.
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
        {Boolean(collectionsError) && (
          <p className="error-text" role="alert">
            {collectionsError}
          </p>
        )}
        {Boolean(actionError) && (
          <p className="error-text" role="alert">
            {actionError}
          </p>
        )}
        {showLocalToastHost && <ToastHost toastRef={localToastRef} />}

        {move && move.currentCollectionId != undefined && (
          <MoveNotesDialog
            collections={move.collections}
            currentCollectionId={move.currentCollectionId}
            noteIds={move.noteIds}
            onClose={move.onClose}
            onMoved={move.onMoved}
            onStayed={move.onStayed}
          />
        )}

        {panels.ownershipOpen && panels.selectedNotes.length > 0 && (
          <BulkOwnershipPanel
            anchorRef={panels.bulkBarRef}
            error={panels.ownershipError}
            notes={panels.selectedNotes}
            onApply={(isOwned) => {
              void panels.onApplyOwnership(isOwned);
            }}
            onClose={panels.onCloseOwnership}
            saving={panels.ownershipSaving}
          />
        )}

        {panels.tagsOpen && panels.selectedNotes.length > 0 && (
          <BulkTagPanel
            anchorRef={panels.bulkBarRef}
            error={panels.tagsError}
            notes={panels.selectedNotes}
            onApply={(change) => {
              void panels.onApplyTags(change);
            }}
            onClearAll={(tagNames) => {
              void panels.onClearAllTags(tagNames);
            }}
            onClose={panels.onCloseTags}
            saving={panels.tagsSaving}
            vocabulary={panels.tagVocabulary}
            vocabularyError={panels.tagVocabularyError}
            vocabularyLoading={panels.tagVocabularyLoading}
          />
        )}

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
