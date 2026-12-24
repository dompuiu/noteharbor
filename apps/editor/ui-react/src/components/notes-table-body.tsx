import CollectionHeading, {
  type CollectionHeadingProperties,
} from "./collection-heading";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type NotesTableBodyModels from "./notes-table-body-models";
import NotesTableBodyOverlays from "./notes-table-body-overlays";
import type TableViewTypes from "../types/table-view";
import type UiTypes from "../types/ui";
import collectTagNames from "../lib/tag-names";
import notesTableBodyPartsModule from "./notes-table-body-parts";
import notesTableBodyViewModule from "./notes-table-body-view";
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

interface NotesTableBodyPage {
  readonly cardBody: LockedReactNode;
  readonly cardClassName: string;
  readonly canResetView: boolean;
  readonly emptyContent: LockedReactNode;
  readonly isEmptyView: boolean;
  readonly resolvedBulkBar: LockedReactNode;
  readonly resolvedFooterSummary: string;
  readonly sortLabel: string;
  readonly sortWord: string;
  readonly tagNames: readonly string[];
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
  { NotesTableBodyTableView } = notesTableBodyViewModule,
  areNotesLoading = function areNotesLoading(
    container: ContainerModel,
  ): boolean {
    return container.loading || container.loadingCollections;
  },
  canResetTableView = function canResetTableView(
    container: ContainerModel,
    table: TableModel,
  ): boolean {
    return (
      container.hasActiveFilters ||
      table.sortKey !== defaultSortKey ||
      table.sortDirection !== "asc" ||
      table.selectedIdSet.size > 0
    );
  },
  isTableViewEmpty = function isTableViewEmpty(table: TableModel): boolean {
    return table.rowsCount === 0 && table.rows.length === 0;
  },
  buildNotesTableBodyPage = function buildNotesTableBodyPage(
    properties: NotesTableBodyProperties,
  ): NotesTableBodyPage {
    const isLoadingNotes = areNotesLoading(properties.container),
      { container, table } = properties;
    return {
      canResetView: canResetTableView(container, table),
      cardBody: tableCardBodyFor(container, isLoadingNotes),
      cardClassName: resolveCardClassName(isLoadingNotes, container.loadError),
      emptyContent: renderEmptyContent(table.rowsCount, container),
      isEmptyView: isTableViewEmpty(table),
      resolvedBulkBar: renderBulkBar(properties.bulk, properties.panels),
      resolvedFooterSummary: resolveFooterSummary(container.notesCount),
      sortLabel: resolveSortLabel(table.sortKey),
      sortWord: resolveSortWord(table.sortDirection),
      tagNames: collectTagNames(container.notes),
    };
  },
  NotesTableBody = function NotesTableBody(
    properties: NotesTableBodyProperties,
  ): JSX.Element {
    const page = buildNotesTableBodyPage(properties);
    return (
      <div className="screen-body" inert={properties.inert}>
        <NotesTableBodyOverlays {...properties} />
        <CollectionHeading {...properties.heading} />
        <NotesTableBodyTableView {...properties} page={page} />
      </div>
    );
  };

export default NotesTableBody;
