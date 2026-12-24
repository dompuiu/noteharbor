import type { ComponentProps, JSX } from "react";
import type NotesTableViewTypes from "./notes-table-view-types";
import TableSurface from "./table-surface";
import notesTableViewFooterModule from "./notes-table-view-footer";
import notesTableViewHelpersModule from "./notes-table-view-helpers";
import notesTableViewRailModule from "./notes-table-view-rail";

type NotesTableViewProperties = NotesTableViewTypes["notesTableViewProperties"];
type NotesTableViewTable = NotesTableViewTypes["notesTableViewTable"];
type TableSurfaceProperties = ComponentProps<typeof TableSurface>;

interface NotesTableSurfaceProperties {
  readonly props: LockNode<NotesTableViewProperties>;
  readonly table: LockNode<NotesTableViewTable>;
}

type SurfaceTableProperties = Pick<
  TableSurfaceProperties,
  | "allVisibleSelected"
  | "ariaBusy"
  | "ariaLabel"
  | "canMove"
  | "canReorder"
  | "columns"
  | "dragStateRef"
  | "handlers"
  | "loading"
  | "notes"
  | "onReorder"
>;
type SurfaceSelectionProperties = Pick<
  TableSurfaceProperties,
  | "reorderRail"
  | "rowCount"
  | "selectAllRef"
  | "selectedIdSet"
  | "sortDirection"
  | "sortKey"
  | "toggleAllVisible"
  | "toggleSort"
>;
type SurfaceLayoutProperties = Pick<
  TableSurfaceProperties,
  | "activeNoteId"
  | "bottomSpacerHeight"
  | "columnWidths"
  | "gutterWidth"
  | "rowHeight"
  | "topSpacerHeight"
  | "totalColumnCount"
>;
type SurfaceContentProperties = Pick<
  TableSurfaceProperties,
  | "bulkBarOpen"
  | "emptyContent"
  | "emptyView"
  | "findBar"
  | "findCurrentNoteId"
  | "findMarksByNoteId"
  | "rowModelsByNoteId"
  | "scrollHandlers"
  | "scrollRef"
  | "showGutter"
  | "tableCellAttributes"
  | "virtualRows"
>;
type SurfaceHandlerProperties = Pick<
  TableSurfaceProperties,
  | "onFirstRow"
  | "onLastRow"
  | "onPage"
  | "onScroll"
  | "onVisibleChange"
  | "rowElementFor"
>;

const { emptyTableRow, rowHeightEstimate, tableGutterWidth } =
    notesTableViewHelpersModule,
  { footerContentFor } = notesTableViewFooterModule,
  { findBarFor } = notesTableViewRailModule,
  isLockedHTMLTableRowElement = function isLockedHTMLTableRowElement(
    element: LockedHTMLElement | undefined,
  ): element is LockedHTMLTableRowElement {
    return element instanceof HTMLTableRowElement;
  },
  createSurfacePageHandler = function createSurfacePageHandler(
    cursor: LockNode<NotesTableViewTable>["cursor"],
  ): (direction: number) => void {
    return function handlePage(direction): void {
      cursor.pageRows(direction);
    };
  },
  createSurfaceScrollHandler = function createSurfaceScrollHandler(
    table: LockNode<NotesTableViewTable>,
    cursor: LockNode<NotesTableViewTable>["cursor"],
  ): () => void {
    return function handleScroll(): void {
      table.columnPan.syncColumnScroll(cursor.scrollRef.current ?? undefined);
    };
  },
  createRowElementFor = function createRowElementFor(
    cursor: LockNode<NotesTableViewTable>["cursor"],
  ): (noteId: number) => LockedHTMLTableRowElement | undefined {
    return function rowElementFor(
      noteId,
    ): LockedHTMLTableRowElement | undefined {
      const element = cursor.rowElementMapRef.current.get(noteId);
      if (isLockedHTMLTableRowElement(element)) {
        return element;
      }
      return undefined;
    };
  },
  buildSurfaceTableProperties = function buildSurfaceTableProperties(
    properties: LockNode<NotesTableViewProperties>,
  ): SurfaceTableProperties {
    return {
      allVisibleSelected: properties.surface.allVisibleSelected,
      ariaBusy: properties.surface.ariaBusy,
      ariaLabel: properties.ariaLabel,
      canMove: properties.surface.canMove,
      canReorder: properties.surface.canReorder,
      columns: properties.columns,
      dragStateRef: properties.surface.dragStateRef,
      handlers: properties.handlers,
      loading: properties.surface.loading,
      notes: properties.rows,
      onReorder: properties.surface.onReorder,
    };
  },
  buildSurfaceSelectionProperties = function buildSurfaceSelectionProperties(
    properties: LockNode<NotesTableViewProperties>,
  ): SurfaceSelectionProperties {
    return {
      reorderRail: properties.surface.reorderRail,
      rowCount: properties.rows.length,
      selectAllRef: properties.surface.selectAllRef,
      selectedIdSet: properties.surface.selectedIdSet,
      sortDirection: properties.surface.sortDirection,
      sortKey: properties.surface.sortKey,
      toggleAllVisible: properties.surface.toggleAllVisible,
      toggleSort: properties.surface.toggleSort,
    };
  },
  buildSurfaceLayoutProperties = function buildSurfaceLayoutProperties(
    properties: LockNode<NotesTableViewProperties>,
    table: LockNode<NotesTableViewTable>,
  ): SurfaceLayoutProperties {
    const { cursor } = table;
    return {
      activeNoteId: cursor.activeNoteId,
      bottomSpacerHeight: cursor.bottomSpacerHeight,
      columnWidths: table.columnWidths,
      gutterWidth: tableGutterWidth,
      rowHeight: rowHeightEstimate,
      topSpacerHeight: cursor.topSpacerHeight,
      totalColumnCount: table.totalColumnCount,
    };
  },
  createSurfaceEmptyContent = function createSurfaceEmptyContent(
    properties: LockNode<NotesTableViewProperties>,
    table: LockNode<NotesTableViewTable>,
  ): TableSurfaceProperties["emptyContent"] {
    return emptyTableRow(
      properties.emptyView,
      properties.emptyContent,
      table.totalColumnCount,
    );
  },
  buildSurfaceContentProperties = function buildSurfaceContentProperties(
    properties: LockNode<NotesTableViewProperties>,
    table: LockNode<NotesTableViewTable>,
  ): SurfaceContentProperties {
    const { cursor, find } = table;
    return {
      bulkBarOpen: Boolean(properties.bulkBar),
      emptyContent: createSurfaceEmptyContent(properties, table),
      emptyView: properties.emptyView ?? false,
      findBar: findBarFor(properties),
      findCurrentNoteId: find.currentMatchId,
      findMarksByNoteId: find.marksByNoteId,
      rowModelsByNoteId: table.rowModelsByNoteId,
      scrollHandlers: table.columnPan.scrollHandlers,
      scrollRef: cursor.scrollRef,
      showGutter: table.vScrollVisible,
      tableCellAttributes: table.tableCellAttributes,
      virtualRows: cursor.virtualRows,
    };
  },
  buildSurfaceHandlerProperties = function buildSurfaceHandlerProperties(
    table: LockNode<NotesTableViewTable>,
  ): SurfaceHandlerProperties {
    const { cursor } = table;
    return {
      onFirstRow: cursor.focusFirstRow,
      onLastRow: cursor.focusLastRow,
      onPage: createSurfacePageHandler(cursor),
      onScroll: createSurfaceScrollHandler(table, cursor),
      onVisibleChange: table.setVScrollVisible,
      rowElementFor: createRowElementFor(cursor),
    };
  },
  buildNotesTableSurfaceProperties = function buildNotesTableSurfaceProperties(
    properties: LockNode<NotesTableViewProperties>,
    table: LockNode<NotesTableViewTable>,
  ): TableSurfaceProperties {
    return {
      ...buildSurfaceContentProperties(properties, table),
      ...buildSurfaceHandlerProperties(table),
      ...buildSurfaceLayoutProperties(properties, table),
      ...buildSurfaceSelectionProperties(properties),
      ...buildSurfaceTableProperties(properties),
    };
  },
  NotesTableSurface = function NotesTableSurface(
    properties: NotesTableSurfaceProperties,
  ): JSX.Element {
    return (
      <>
        <TableSurface
          {...buildNotesTableSurfaceProperties(
            properties.props,
            properties.table,
          )}
        />
        {properties.props.bulkBar}
      </>
    );
  },
  notesTableViewSurfaceModule = {
    NotesTableSurface,
    footerContentFor,
  };

export default notesTableViewSurfaceModule;
