import { type UIEventHandler, useId } from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import tableSurfaceHeaderCellsModule from "./table-surface-header-cells";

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

interface TableSurfaceModel {
  readonly contentClassName: string;
  readonly contentProperties: TableContentsProperties;
  readonly scrollId: string;
}

interface ScrollViewportProperties {
  readonly ariaLabel?: string;
  readonly contentProperties: TableContentsProperties;
  readonly onScroll: UIEventHandler<LockedHTMLDivElement>;
  readonly role: "region" | undefined;
  readonly scrollHandlers: TableViewTypes.ColumnPanScrollHandlers;
  readonly scrollId: string;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface TableScrollbarSurfaceProperties {
  readonly ariaControls: string;
  readonly loading: boolean;
  readonly onFirstRow: () => void;
  readonly onLastRow: () => void;
  readonly onPage: (direction: number) => void;
  readonly onVisibleChange: (isVisible: boolean) => void;
  readonly rowCount: number;
  readonly rowHeight: number;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

const { createTableHeaderContext } = tableSurfaceHeaderCellsModule,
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
  createSurfaceHeaderContext = function createSurfaceHeaderContext(
    properties: TableSurfaceProperties,
  ): ReturnType<typeof createTableHeaderContext> {
    return createTableHeaderContext({
      allVisibleSelected: properties.allVisibleSelected,
      selectAllRef: properties.selectAllRef,
      sortDirection: properties.sortDirection,
      sortKey: properties.sortKey,
      toggleAllVisible: properties.toggleAllVisible,
      toggleSort: properties.toggleSort,
    });
  },
  useTableSurfaceModel = function useTableSurfaceModel(
    properties: TableSurfaceProperties,
  ): TableSurfaceModel {
    const scrollId = useId(),
      headerContext = createSurfaceHeaderContext(properties),
      contentClassName = tableScrollContentClassName(
        properties.emptyView,
        properties.bulkBarOpen ?? false,
      ),
      contentProperties = {
        ...properties,
        contentClassName,
        headerContext,
      };
    return { contentClassName, contentProperties, scrollId };
  },
  scrollViewportProperties = function scrollViewportProperties(
    properties: TableSurfaceProperties,
    model: TableSurfaceModel,
  ): ScrollViewportProperties {
    return {
      ariaLabel: properties.ariaLabel,
      contentProperties: model.contentProperties,
      onScroll: properties.onScroll,
      role: tableViewportRole(properties.ariaLabel),
      scrollHandlers: properties.scrollHandlers,
      scrollId: model.scrollId,
      scrollRef: properties.scrollRef,
    };
  },
  tableScrollbarProperties = function tableScrollbarProperties(
    properties: TableSurfaceProperties,
    scrollId: string,
  ): TableScrollbarSurfaceProperties {
    return {
      ariaControls: scrollId,
      loading: properties.loading,
      onFirstRow: properties.onFirstRow,
      onLastRow: properties.onLastRow,
      onPage: properties.onPage,
      onVisibleChange: properties.onVisibleChange,
      rowCount: properties.rowCount,
      rowHeight: properties.rowHeight,
      scrollRef: properties.scrollRef,
    };
  },
  tableSurfaceModelModule = {
    scrollViewportProperties,
    tableScrollbarProperties,
    useTableSurfaceModel,
  };

export default tableSurfaceModelModule;
