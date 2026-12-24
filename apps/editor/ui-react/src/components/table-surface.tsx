import type { JSX } from "react";
import TableRows from "./table-rows";
import TableScrollbar from "./table-scrollbar";
import tableSurfaceHeaderModule from "./table-surface-header";
import tableSurfaceModelModule from "./table-surface-model";

type TableSurfaceProperties = Parameters<
  typeof tableSurfaceModelModule.useTableSurfaceModel
>[0];
type TableSurfaceModel = ReturnType<
  typeof tableSurfaceModelModule.useTableSurfaceModel
>;
type TableContentsProperties = TableSurfaceModel["contentProperties"];
type ScrollViewportProperties = ReturnType<
  typeof tableSurfaceModelModule.scrollViewportProperties
>;

// The table card's viewport: the optional find bar floating over the rows,
// The single scroller that owns both axes, the sticky header, the virtualized
// Body, and the custom vertical scrollbar. Every screen that paints the notes
// Table uses this one composition, so a column, a header cell or a scroll
// Affordance can never drift between screens.
const { TableColumnGroup, TableHeader } = tableSurfaceHeaderModule,
  { scrollViewportProperties, tableScrollbarProperties, useTableSurfaceModel } =
    tableSurfaceModelModule,
  scrollReferenceCallback = function scrollReferenceCallback(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): (element: LockedHTMLDivElement | null) => void {
    return function handleScrollReference(
      element: LockedHTMLDivElement | null,
    ): void {
      Reflect.set(scrollReference, "current", element);
    };
  },
  TableContents = function TableContents(
    properties: TableContentsProperties,
  ): JSX.Element {
    return (
      <div className={properties.contentClassName}>
        <table aria-busy={properties.ariaBusy || undefined}>
          <TableColumnGroup {...properties} />
          <TableHeader {...properties} />
          <TableRows {...properties} />
        </table>
      </div>
    );
  },
  ScrollViewport = function ScrollViewport(
    properties: ScrollViewportProperties,
  ): JSX.Element {
    return (
      <div
        aria-label={properties.ariaLabel}
        className="table-scroll-x"
        id={properties.scrollId}
        role={properties.role}
        {...properties.scrollHandlers}
        onScroll={properties.onScroll}
        ref={scrollReferenceCallback(properties.scrollRef)}
      >
        <TableContents {...properties.contentProperties} />
      </div>
    );
  },
  TableSurface = function TableSurface(
    properties: TableSurfaceProperties,
  ): JSX.Element {
    const model = useTableSurfaceModel(properties);
    return (
      <div className="table-viewport">
        {properties.findBar}
        <ScrollViewport {...scrollViewportProperties(properties, model)} />
        <TableScrollbar
          {...tableScrollbarProperties(properties, model.scrollId)}
        />
      </div>
    );
  };

export default TableSurface;
