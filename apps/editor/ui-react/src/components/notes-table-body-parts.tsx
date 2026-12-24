import type { ComponentProps, JSX, ReactNode } from "react";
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

interface TableCardBodyProperties {
  readonly container: LoadStateContainer;
  readonly loadingNotes: boolean;
}

type BulkBarProperties = ComponentProps<typeof TableBulkBar>;
type BulkBarStateProperties = Pick<
  BulkBarProperties,
  | "barRef"
  | "canMove"
  | "canMoveSelectionDown"
  | "canMoveSelectionUp"
  | "canReorder"
  | "ownershipOpen"
  | "ownershipSaving"
  | "selectedCount"
  | "selectionContiguous"
  | "tagsOpen"
  | "tagsSaving"
>;
type BulkBarActionProperties = Pick<
  BulkBarProperties,
  | "onClear"
  | "onDelete"
  | "onLeaveBackward"
  | "onLeaveForward"
  | "onMove"
  | "onMoveSelectionDown"
  | "onMoveSelectionUp"
  | "onOwnership"
  | "onTags"
  | "saving"
>;
type BulkBarPanelProperties = Pick<
  BulkBarProperties,
  "ownershipButtonRef" | "tagsButtonRef"
>;

const { TableLoadErrorBody, TableLoadingBody } = tableLoadBodiesModule,
  { getTableColumn } = tableColumnsModule,
  TableCardBody = function TableCardBody(
    properties: TableCardBodyProperties,
  ): JSX.Element | undefined {
    if (properties.loadingNotes) {
      return (
        <TableLoadingBody detail="Reading the notes stored on this device." />
      );
    }
    if (properties.container.loadError.length === 0) {
      return undefined;
    }
    return (
      <TableLoadErrorBody
        error={properties.container.loadError}
        errorTitle="Couldn’t load this collection’s notes."
        onRetry={properties.container.onRetryLoad}
      />
    );
  },
  tableCardBodyFor = function tableCardBodyFor(
    container: LoadStateContainer,
    isLoadingNotes: boolean,
  ): JSX.Element | undefined {
    if (!isLoadingNotes && container.loadError.length === 0) {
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
    if (loadError.length > 0) {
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
  // The empty view is the one body row the card still owns: it is not a note
  // And it only exists while the list is empty.
  renderEmptyContent = function renderEmptyContent(
    rowsCount: number,
    container: EmptyContentContainer,
  ): ReactNode {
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
  buildBulkBarStateProperties = function buildBulkBarStateProperties(
    bulk: NotesTableBodyModels["bulk"],
  ): BulkBarStateProperties {
    return {
      barRef: bulk.barRef,
      canMove: bulk.canMove,
      canMoveSelectionDown: bulk.canMoveSelectionDown,
      canMoveSelectionUp: bulk.canMoveSelectionUp,
      canReorder: bulk.canReorder,
      ownershipOpen: bulk.ownershipOpen,
      ownershipSaving: bulk.ownershipSaving,
      selectedCount: bulk.selectedCount,
      selectionContiguous: bulk.selectionContiguous,
      tagsOpen: bulk.tagsOpen,
      tagsSaving: bulk.tagsSaving,
    };
  },
  buildBulkBarActionProperties = function buildBulkBarActionProperties(
    bulk: NotesTableBodyModels["bulk"],
  ): BulkBarActionProperties {
    return {
      onClear: bulk.onClear,
      onDelete: bulk.onDelete,
      onLeaveBackward: bulk.onLeaveBackward,
      onLeaveForward: bulk.onLeaveForward,
      onMove: bulk.onMove,
      onMoveSelectionDown: bulk.onMoveSelectionDown,
      onMoveSelectionUp: bulk.onMoveSelectionUp,
      onOwnership: bulk.onOwnership,
      onTags: bulk.onTags,
      saving: bulk.reorderLoading,
    };
  },
  buildBulkBarPanelProperties = function buildBulkBarPanelProperties(
    panels: BulkBarPanels,
  ): BulkBarPanelProperties {
    return {
      ownershipButtonRef: panels.ownershipButtonRef,
      tagsButtonRef: panels.tagsButtonRef,
    };
  },
  buildBulkBarProperties = function buildBulkBarProperties(
    bulk: NotesTableBodyModels["bulk"],
    panels: BulkBarPanels,
  ): BulkBarProperties {
    return {
      ...buildBulkBarActionProperties(bulk),
      ...buildBulkBarPanelProperties(panels),
      ...buildBulkBarStateProperties(bulk),
    };
  },
  renderBulkBar = function renderBulkBar(
    bulk: NotesTableBodyModels["bulk"],
    panels: BulkBarPanels,
  ): ReactNode {
    if (bulk.selectedCount) {
      return <TableBulkBar {...buildBulkBarProperties(bulk, panels)} />;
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
