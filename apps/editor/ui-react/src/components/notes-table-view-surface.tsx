import type { JSX } from "react";
import type NotesTableViewTypes from "./notes-table-view-types";
import TableSurface from "./table-surface";
import notesTableViewHelpersModule from "./notes-table-view-helpers";
import notesTableViewRailModule from "./notes-table-view-rail";

type NotesTableViewProperties = NotesTableViewTypes["notesTableViewProperties"];
type NotesTableViewTable = NotesTableViewTypes["notesTableViewTable"];

const { emptyTableRow, rowHeightEstimate, tableGutterWidth } =
    notesTableViewHelpersModule,
  { findBarFor } = notesTableViewRailModule,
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
    if (properties.body !== null && properties.body !== undefined) {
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
  notesTableViewSurfaceModule = {
    NotesTableSurface,
    footerContentFor,
  };

export default notesTableViewSurfaceModule;
