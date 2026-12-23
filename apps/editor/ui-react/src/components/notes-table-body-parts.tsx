import type { JSX, ReactNode } from "react";
import type NotesTableBodyModels from "./notes-table-body-models";
import TableBulkBar from "./table-bulk-bar";
import TableEmptyContent from "./table-empty-content";
import tableColumnsModule from "../lib/table-columns";
import tableLoadBodiesModule from "./table-load-bodies";

interface LoadStateContainer {
  readonly loadError: string;
  readonly onRetryLoad: () => void;
}

interface EmptyContentContainer {
  readonly hasActiveFilters: boolean;
  readonly isCollectionEditing: boolean;
  readonly isNewCollection: boolean;
  readonly noCollections: boolean;
  readonly notesCount: number;
  readonly onClearFilters: () => void;
  readonly onCreateNote: () => void;
}

interface BulkBarPanels {
  readonly ownershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly tagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
}

const { TableLoadErrorBody, TableLoadingBody } = tableLoadBodiesModule,
  { getTableColumn } = tableColumnsModule,
  TableCardBody = function TableCardBody({
    container,
    loadingNotes,
  }: {
    readonly container: LoadStateContainer;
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
  tableCardBodyFor = function tableCardBodyFor(
    container: LoadStateContainer,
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
    container: EmptyContentContainer,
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
    bulk: NotesTableBodyModels["bulk"],
    panels: BulkBarPanels,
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
  notesTableBodyPartsModule = {
    renderBulkBar,
    renderEmptyContent,
    resolveCardClassName,
    resolveFooterSummary,
    resolveSortLabel,
    resolveSortWord,
    tableCardBodyFor,
  };

export default notesTableBodyPartsModule;
