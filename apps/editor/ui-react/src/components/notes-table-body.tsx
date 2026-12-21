import CollectionHeading, {
  type CollectionHeadingProperties,
} from "./collection-heading";
import NotesTableView, { type NotesTableController } from "./notes-table-view";
import type { ReactNode, RefObject } from "react";
import BulkOwnershipPanel from "./bulk-ownership-panel";
import BulkTagPanel from "./bulk-tag-panel";
import type DomainTypes from "../types/domain";
import MoveNotesDialog from "./move-notes-dialog";
import TableBulkBar from "./table-bulk-bar";
import TableEmptyContent from "./table-empty-content";
import type TableViewTypes from "../types/table-view";
import type UiTypes from "../types/ui";
import collectTagNames from "../lib/tag-names";
import tableColumnsModule from "../lib/table-columns";
import tableLoadBodiesModule from "./table-load-bodies";
import toastModule from "./toast";

interface BulkBarModel {
  barRef: RefObject<HTMLDivElement | null>;
  canMove: boolean;
  canMoveSelectionDown: boolean;
  canMoveSelectionUp: boolean;
  canReorder: boolean;
  onClear: () => void;
  onDelete: (reportWorkStarted?: () => void) => void | Promise<void>;
  onLeaveBackward: () => void;
  onLeaveForward: () => void;
  onMove: () => void;
  onMoveSelectionDown: () => void;
  onMoveSelectionUp: () => void;
  onOwnership: () => void;
  onTags: () => void;
  ownershipOpen: boolean;
  ownershipSaving: boolean;
  reorderLoading: boolean;
  selectedCount: number;
  selectionContiguous: boolean;
  tagsOpen: boolean;
  tagsSaving: boolean;
}

interface MoveModel {
  collections: DomainTypes.Collection[];
  currentCollectionId: number | undefined;
  noteIds: number[];
  onClose: () => void;
  onMoved: (destinationId: number, movedCount: number) => void;
  onStayed: (message: ReactNode | undefined, movedIds?: number[]) => void;
}

interface PanelsModel {
  bulkBarRef: RefObject<HTMLDivElement | null>;
  ownershipButtonRef: RefObject<HTMLButtonElement | null>;
  onApplyOwnership: (isOwned: boolean) => void | Promise<void>;
  onApplyTags: (change: {
    add: string[];
    remove: string[];
  }) => void | Promise<void>;
  onClearAllTags: (tagNames: string[]) => void | Promise<void>;
  onCloseOwnership: () => void;
  onCloseTags: () => void;
  ownershipError: string;
  ownershipOpen: boolean;
  ownershipSaving: boolean;
  selectedNotes: DomainTypes.Note[];
  tagVocabulary: string[];
  tagVocabularyError: string;
  tagVocabularyLoading: boolean;
  tagsButtonRef: RefObject<HTMLButtonElement | null>;
  tagsError: string;
  tagsOpen: boolean;
  tagsSaving: boolean;
}

interface TableModel {
  allVisibleSelected: boolean;
  canMove: boolean;
  canReorder: boolean;
  columns: DomainTypes.TableColumn[];
  conditions: DomainTypes.FilterCondition[];
  dragStateRef: RefObject<TableViewTypes.DragState>;
  findStatus: ReactNode;
  filterBarRef: RefObject<{ focus: () => void; reset: () => void } | null>;
  focusAnchorRef: RefObject<HTMLElement | null>;
  footerHint: ReactNode;
  footerStatus: ReactNode;
  hideableColumns: DomainTypes.TableColumn[];
  lastVisibleDataColumnKey: string | undefined;
  loading: boolean;
  onCloseShortcuts: () => void;
  onConditionsChange: (next: TableViewTypes.ConditionsUpdater) => void;
  onDragOver: (event: React.DragEvent<HTMLElement>) => void;
  onResetView: () => void;
  onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number | undefined,
    placement: "before" | "after",
  ) => void | Promise<void>;
  onToggleColumn: (key: string) => void;
  railStart: ReactNode;
  reorderAnnouncement: string;
  reorderRail: boolean;
  rows: DomainTypes.Note[];
  rowsCount: number;
  rowsPending: boolean;
  searchColumns: DomainTypes.TableColumn[];
  selectAllRef: RefObject<HTMLInputElement | null>;
  selectedIdSet: Set<number>;
  shellRef: RefObject<HTMLDivElement | null>;
  showShortcutsHelp: boolean;
  sortDirection: "asc" | "desc";
  sortKey: string | undefined;
  table: NotesTableController;
  toggleAllVisible: () => void;
  toggleSort: (key: string) => void;
  visibleColumnKeys: string[];
}

interface ContainerModel {
  hasActiveFilters: boolean;
  notes: DomainTypes.Note[];
  isCollectionEditing: boolean;
  isNewCollection: boolean;
  loadError: string;
  loading: boolean;
  loadingCollections: boolean;
  noCollections: boolean;
  notesCount: number;
  onClearFilters: () => void;
  onCreateNote: () => void;
  onRetryLoad: () => void;
}

interface NotesTableBodyProperties {
  actionError: string;
  bulk: BulkBarModel;
  collectionsError: string;
  container: ContainerModel;
  handlers: TableViewTypes.RowHandlers;
  heading: CollectionHeadingProperties;
  inert: boolean;
  localToastRef: RefObject<UiTypes.ToastHandle | null>;
  move: MoveModel | undefined;
  panels: PanelsModel;
  showLocalToastHost: boolean;
  table: TableModel;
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
    container: ContainerModel;
    loadingNotes: boolean;
  }) {
    if (loadingNotes) {
      return (
        <TableLoadingBody detail="Reading the notes stored on this device." />
      );
    }

    if (!container.loadError) {
      return;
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
  ) {
    if (!isLoadingNotes && !container.loadError) {
      return;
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
    let value;
    if (sortKey) {
      value = getTableColumn(sortKey)?.label;
    } else {
      value = undefined;
    }
    return value ?? "#";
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

    return;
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

    return;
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
  }: NotesTableBodyProperties) {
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
        {Boolean(showLocalToastHost) && <ToastHost toastRef={localToastRef} />}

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

        {Boolean(panels.ownershipOpen && panels.selectedNotes.length > 0) && (
          <BulkOwnershipPanel
            anchorRef={panels.bulkBarRef}
            error={panels.ownershipError}
            notes={panels.selectedNotes}
            onApply={panels.onApplyOwnership}
            onClose={panels.onCloseOwnership}
            saving={panels.ownershipSaving}
          />
        )}

        {Boolean(panels.tagsOpen && panels.selectedNotes.length > 0) && (
          <BulkTagPanel
            anchorRef={panels.bulkBarRef}
            error={panels.tagsError}
            notes={panels.selectedNotes}
            onApply={panels.onApplyTags}
            onClearAll={panels.onClearAllTags}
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
