import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import type NotesTableBodyModels from "./notes-table-body-models";
import NotesTableView from "./notes-table-view";
import type TableViewTypes from "../types/table-view";

type TableViewProperties = ComponentProps<typeof NotesTableView>;
type SurfaceProperties = TableViewProperties["surface"];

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
  readonly table: TableViewTypes.NotesTableViewTable;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
  readonly visibleColumnKeys: readonly string[];
}

interface ContainerSummary {
  readonly notesCount: number;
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

interface TableViewHostProperties {
  readonly bulk: NotesTableBodyModels["bulk"];
  readonly container: ContainerSummary;
  readonly handlers: TableViewTypes.RowHandlers;
  readonly panels: NotesTableBodyModels["panels"];
  readonly table: TableModel;
}

interface NotesTableBodyTableViewProperties extends TableViewHostProperties {
  readonly page: NotesTableBodyPage;
}

interface FooterAnnouncerProperties {
  readonly announcement: string;
}

interface FooterSummaryProperties {
  readonly container: ContainerSummary;
  readonly page: NotesTableBodyPage;
  readonly table: TableModel;
}

type ActionProperties = Pick<
  TableViewProperties,
  "onCloseShortcuts" | "onDragOver" | "onResetView" | "onToggleColumn"
>;
type ColumnsProperties = Pick<
  TableViewProperties,
  | "columns"
  | "hideableColumns"
  | "lastVisibleDataColumnKey"
  | "rows"
  | "visibleColumnKeys"
>;
type ContentProperties = Pick<
  TableViewProperties,
  "footerHint" | "footerStatus" | "railStart" | "showShortcutsHelp" | "table"
>;
type FilterProperty = Pick<TableViewProperties, "filterBar">;
type FooterProperties = Pick<
  TableViewProperties,
  "footerAnnouncer" | "footerSummary"
>;
type PageContentProperties = Pick<
  TableViewProperties,
  | "body"
  | "bulkBar"
  | "canResetView"
  | "cardClassName"
  | "emptyContent"
  | "emptyView"
>;
type ReferenceProperties = Pick<
  TableViewProperties,
  "filterBarRef" | "focusAnchorRef" | "shellRef"
>;
type SurfaceProperty = Pick<TableViewProperties, "surface">;

const NotesTableFooterAnnouncer = function NotesTableFooterAnnouncer(
    properties: FooterAnnouncerProperties,
  ): JSX.Element {
    return (
      <p aria-atomic="true" aria-live="polite" className="table-announcer">
        {properties.announcement}
      </p>
    );
  },
  NotesTableFooterSummary = function NotesTableFooterSummary(
    properties: Readonly<FooterSummaryProperties>,
  ): JSX.Element {
    return (
      <>
        Showing {properties.table.rows.length} of{" "}
        {properties.container.notesCount}{" "}
        {properties.page.resolvedFooterSummary} · sorted by{" "}
        {properties.page.sortLabel} {properties.page.sortWord}
        {properties.table.findStatus}
        {properties.table.selectedIdSet.size > 0 &&
          ` · ${properties.table.selectedIdSet.size} selected`}
      </>
    );
  },
  buildTableViewActionProperties = function buildTableViewActionProperties(
    table: TableModel,
  ): ActionProperties {
    return {
      onCloseShortcuts: table.onCloseShortcuts,
      onDragOver: table.onDragOver,
      onResetView: table.onResetView,
      onToggleColumn: table.onToggleColumn,
    };
  },
  buildTableViewColumnsProperties = function buildTableViewColumnsProperties(
    table: TableModel,
  ): ColumnsProperties {
    return {
      columns: table.columns,
      hideableColumns: table.hideableColumns,
      lastVisibleDataColumnKey: table.lastVisibleDataColumnKey,
      rows: table.rows,
      visibleColumnKeys: table.visibleColumnKeys,
    };
  },
  buildTableViewContentProperties = function buildTableViewContentProperties(
    table: TableModel,
  ): ContentProperties {
    return {
      footerHint: table.footerHint,
      footerStatus: table.footerStatus,
      railStart: table.railStart,
      showShortcutsHelp: table.showShortcutsHelp,
      table: table.table,
    };
  },
  buildTableViewFilterProperties = function buildTableViewFilterProperties(
    table: TableModel,
    tagNames: readonly string[],
  ): FilterProperty {
    return {
      filterBar: {
        conditions: table.conditions,
        hasRows: table.rows.length > 0,
        onConditionsChange: table.onConditionsChange,
        searchColumns: table.searchColumns,
        tagNames,
      },
    };
  },
  buildTableViewFooterProperties = function buildTableViewFooterProperties(
    properties: Readonly<NotesTableBodyTableViewProperties>,
  ): FooterProperties {
    const { container, page, table } = properties;
    return {
      footerAnnouncer: (
        <NotesTableFooterAnnouncer announcement={table.reorderAnnouncement} />
      ),
      footerSummary: (
        <NotesTableFooterSummary
          container={container}
          page={page}
          table={table}
        />
      ),
    };
  },
  buildTableViewPageContentProperties =
    function buildTableViewPageContentProperties(
      page: Readonly<NotesTableBodyPage>,
    ): PageContentProperties {
      return {
        body: page.cardBody,
        bulkBar: page.resolvedBulkBar,
        canResetView: page.canResetView,
        cardClassName: page.cardClassName,
        emptyContent: page.emptyContent,
        emptyView: page.isEmptyView,
      };
    },
  buildTableViewReferenceProperties =
    function buildTableViewReferenceProperties(
      table: TableModel,
    ): ReferenceProperties {
      return {
        filterBarRef: table.filterBarRef,
        focusAnchorRef: table.focusAnchorRef,
        shellRef: table.shellRef,
      };
    },
  buildSurfaceProperties = function buildSurfaceProperties(
    table: TableModel,
  ): SurfaceProperties {
    return {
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
    };
  },
  buildTableViewSurfaceProperty = function buildTableViewSurfaceProperty(
    table: TableModel,
  ): SurfaceProperty {
    return { surface: buildSurfaceProperties(table) };
  },
  buildNotesTableViewProperties = function buildNotesTableViewProperties(
    properties: Readonly<NotesTableBodyTableViewProperties>,
  ): TableViewProperties {
    const { page, table } = properties;
    return {
      ...buildTableViewActionProperties(table),
      ...buildTableViewColumnsProperties(table),
      ...buildTableViewContentProperties(table),
      ...buildTableViewFilterProperties(table, page.tagNames),
      ...buildTableViewFooterProperties(properties),
      ...buildTableViewPageContentProperties(page),
      ...buildTableViewReferenceProperties(table),
      ...buildTableViewSurfaceProperty(table),
      handlers: properties.handlers,
    };
  },
  NotesTableBodyTableView = function NotesTableBodyTableView(
    properties: Readonly<NotesTableBodyTableViewProperties>,
  ): JSX.Element {
    return <NotesTableView {...buildNotesTableViewProperties(properties)} />;
  },
  notesTableBodyViewModule = {
    NotesTableBodyTableView,
  };

export default notesTableBodyViewModule;
