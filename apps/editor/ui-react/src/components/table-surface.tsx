import { type JSX, type UIEventHandler, useId } from "react";
import type DomainTypes from "../types/domain";
import TableRows from "./table-rows";
import TableScrollbar from "./table-scrollbar";
import type TableViewTypes from "../types/table-view";
import tableSurfaceHeaderCellsModule from "./table-surface-header-cells";
import tableSurfaceHeaderModule from "./table-surface-header";

interface TableSurfaceProperties {
  readonly activeNoteId: number | undefined;
  readonly allVisibleSelected: boolean;
  readonly ariaBusy: boolean;
  readonly ariaLabel?: string;
  readonly bottomSpacerHeight: number;
  readonly bulkBarOpen?: boolean;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly emptyContent: LockedReactNode;
  readonly emptyView: boolean;
  readonly findBar?: LockedReactNode;
  readonly findCurrentNoteId: number | undefined;
  readonly findMarksByNoteId: {
    readonly get: (
      noteId: number,
    ) => Record<string, readonly string[]> | undefined;
  };
  readonly gutterWidth: number;
  readonly handlers: TableViewTypes.RowHandlers;
  readonly loading: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly onFirstRow: () => void;
  readonly onLastRow: () => void;
  readonly onPage: (direction: number) => void;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly onScroll: UIEventHandler<LockedHTMLDivElement>;
  readonly onVisibleChange: (isVisible: boolean) => void;
  readonly reorderRail: boolean;
  readonly rowCount: number;
  readonly rowElementFor: (
    noteId: number,
  ) => LockedHTMLTableRowElement | undefined;
  readonly rowHeight: number;
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  readonly scrollHandlers: TableViewTypes.ColumnPanScrollHandlers;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly selectAllRef?: LockedReference<LockedHTMLInputElement>;
  readonly selectedIdSet: { readonly has: (noteId: number) => boolean };
  readonly showGutter: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly tableCellAttributes: (
    column: DomainTypes.TableColumn,
  ) => TableViewTypes.StickyCellAttributes;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
  readonly topSpacerHeight: number;
  readonly totalColumnCount: number;
  readonly virtualRows: readonly { readonly index: number }[];
}

interface TableContentsProperties extends TableSurfaceProperties {
  readonly contentClassName: string;
  readonly headerContext: ReturnType<
    typeof tableSurfaceHeaderCellsModule.createTableHeaderContext
  >;
}

// The table card's viewport: the optional find bar floating over the rows,
// The single scroller that owns both axes, the sticky header, the virtualized
// Body, and the custom vertical scrollbar. Every screen that paints the notes
// Table uses this one composition, so a column, a header cell or a scroll
// Affordance can never drift between screens.
const { TableColumnGroup, TableHeader } = tableSurfaceHeaderModule,
  { createTableHeaderContext } = tableSurfaceHeaderCellsModule,
  tableViewportRole = function tableViewportRole(
    ariaLabel: string | undefined,
  ): "region" | undefined {
    if (ariaLabel !== undefined && ariaLabel !== "") {
      return "region";
    }
    return undefined;
  },
  tableScrollContentClassName = function tableScrollContentClassName(
    isEmptyView: boolean,
    isBulkBarOpen: boolean,
  ): string {
    let emptyClass = "",
      bulkClass = "";
    if (isEmptyView) {
      emptyClass = " is-empty-view";
    }

    if (isBulkBarOpen) {
      bulkClass = " has-bulk-bar";
    }
    return `table-scroll-content${emptyClass}${bulkClass}`;
  },
  TableContents = function TableContents({
    activeNoteId,
    ariaBusy,
    bottomSpacerHeight,
    canMove,
    canReorder,
    columnWidths,
    columns,
    contentClassName,
    dragStateRef,
    emptyContent,
    findCurrentNoteId,
    findMarksByNoteId,
    gutterWidth,
    handlers,
    headerContext,
    notes,
    onReorder,
    reorderRail,
    rowElementFor,
    rowModelsByNoteId,
    selectedIdSet,
    showGutter,
    tableCellAttributes,
    topSpacerHeight,
    totalColumnCount,
    virtualRows,
  }: TableContentsProperties): JSX.Element {
    return (
      <div className={contentClassName}>
        <table aria-busy={ariaBusy || undefined}>
          <TableColumnGroup
            columnWidths={columnWidths}
            columns={columns}
            gutterWidth={gutterWidth}
            showGutter={showGutter}
          />
          <TableHeader
            columns={columns}
            headerContext={headerContext}
            showGutter={showGutter}
            tableCellAttributes={tableCellAttributes}
          />
          <TableRows
            activeNoteId={activeNoteId}
            canMove={canMove}
            canReorder={canReorder}
            columns={columns}
            dragStateRef={dragStateRef}
            emptyContent={emptyContent}
            findCurrentNoteId={findCurrentNoteId}
            findMarksByNoteId={findMarksByNoteId}
            handlers={handlers}
            notes={notes}
            onReorder={onReorder}
            reorderRail={reorderRail}
            rowElementFor={rowElementFor}
            rowModelsByNoteId={rowModelsByNoteId}
            selectedIdSet={selectedIdSet}
            showGutter={showGutter}
            topSpacerHeight={topSpacerHeight}
            bottomSpacerHeight={bottomSpacerHeight}
            totalColumnCount={totalColumnCount}
            virtualRows={virtualRows}
          />
        </table>
      </div>
    );
  },
  TableSurface = function TableSurface(
    surfaceProperties: TableSurfaceProperties,
  ): JSX.Element {
    const {
        allVisibleSelected,
        ariaLabel,
        bulkBarOpen = false,
        emptyView,
        findBar,
        loading,
        onFirstRow,
        onLastRow,
        onPage,
        onScroll,
        onVisibleChange,
        rowCount,
        rowHeight,
        scrollHandlers,
        scrollRef,
        selectAllRef,
        sortDirection,
        sortKey,
        toggleAllVisible,
        toggleSort,
      } = surfaceProperties,
      scrollId = useId(),
      // The selection header cell is the select-all hit target; a click on the box
      // Itself lands on the input's own change.
      resolvedRole = tableViewportRole(ariaLabel),
      contentClassName = tableScrollContentClassName(emptyView, bulkBarOpen),
      headerContext = createTableHeaderContext({
        allVisibleSelected,
        selectAllRef,
        sortDirection,
        sortKey,
        toggleAllVisible,
        toggleSort,
      });

    return (
      <div className="table-viewport">
        {findBar}
        <div
          aria-label={ariaLabel}
          className="table-scroll-x"
          id={scrollId}
          role={resolvedRole}
          {...scrollHandlers}
          onScroll={onScroll}
          ref={(element: LockedHTMLDivElement | null): void => {
            Reflect.set(scrollRef, "current", element);
          }}
        >
          <TableContents
            {...surfaceProperties}
            contentClassName={contentClassName}
            headerContext={headerContext}
          />
        </div>
        <TableScrollbar
          ariaControls={scrollId}
          loading={loading}
          onFirstRow={onFirstRow}
          onLastRow={onLastRow}
          onPage={onPage}
          onVisibleChange={onVisibleChange}
          rowCount={rowCount}
          rowHeight={rowHeight}
          scrollRef={scrollRef}
        />
      </div>
    );
  };

export default TableSurface;
