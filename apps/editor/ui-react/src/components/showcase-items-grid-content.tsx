"use no memo";

import { type JSX, useCallback, useRef } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseAddCard from "./showcase-add-card";
import ShowcaseGrid from "./showcase-grid";
import type ShowcaseGridWindowTypes from "../lib/showcase-grid-window-types";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import showcaseGridMetricsModule from "../lib/showcase-grid-metrics";
import showcaseGridWindowModule from "../lib/use-showcase-grid-window";
import showcaseItemsGridCellModule from "./showcase-items-grid-cell";

type GridWindowState = ShowcaseGridWindowTypes["GridWindowState"];
type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];
type ShowcaseItemsGridContentProperties =
  ShowcaseItemsGridTypes["ShowcaseItemsGridContentProperties"];

interface GridShellProperties {
  readonly children: LockedReactNode;
  readonly grid: ShowcaseCellGridProperties;
  readonly gridRef: (element: LockedHTMLElement | null) => void;
  readonly gridWindow: GridWindowState | undefined;
}

interface VirtualItems {
  readonly gridWindow: GridWindowState | undefined;
  readonly gridRef: (element: LockedHTMLElement | null) => void;
  readonly visible: readonly DomainTypes.ShowcaseNode[];
}

interface AddCardProperties {
  readonly grid: ShowcaseCellGridProperties;
}

interface GridItemsProperties {
  readonly grid: ShowcaseCellGridProperties;
  readonly gridWindow: GridWindowState | undefined;
  readonly renderItem: (
    item: DomainTypes.ShowcaseNode,
  ) => JSX.Element | undefined;
  readonly visible: readonly DomainTypes.ShowcaseNode[];
}

interface VirtualizedGridContent {
  readonly gridRef: (element: LockedHTMLElement | null) => void;
  readonly gridWindow: GridWindowState | undefined;
  readonly renderItem: (
    item: DomainTypes.ShowcaseNode,
  ) => JSX.Element | undefined;
  readonly visible: readonly DomainTypes.ShowcaseNode[];
}

const { VIRTUALIZE_THRESHOLD } = showcaseGridMetricsModule,
  { renderGridItem } = showcaseItemsGridCellModule,
  { useShowcaseGridWindow } = showcaseGridWindowModule,
  gridLayoutKey = function gridLayoutKey(
    grid: Readonly<ShowcaseCellGridProperties>,
  ): string {
    return `${grid.photoSize}|${grid.catalogLayout}|${String(grid.reorderEnabled)}`;
  },
  GridSpacer = function GridSpacer(properties: {
    readonly height: number;
  }): JSX.Element | undefined {
    if (properties.height <= 0) {
      return undefined;
    }
    return (
      <div
        aria-hidden="true"
        className="showcase-grid-spacer"
        style={{ gridColumn: "1 / -1", height: `${properties.height}px` }}
      />
    );
  },
  sliceVisibleItems = function sliceVisibleItems(
    items: readonly DomainTypes.ShowcaseNode[],
    gridWindow: GridWindowState | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (gridWindow === undefined) {
      return items;
    }
    return items.slice(gridWindow.startIndex, gridWindow.endIndex);
  },
  gridElementFrom = function gridElementFrom(
    element: LockedHTMLElement | null,
  ): LockedHTMLElement | undefined {
    if (element === null) {
      return undefined;
    }
    return element;
  },
  useGridElementReference = function useGridElementReference(): {
    readonly gridReference: LockedReferenceObject<
      LockedHTMLElement | undefined
    >;
    readonly setGridReference: (element: LockedHTMLElement | null) => void;
  } {
    const gridReference = useRef<LockedHTMLElement | undefined>(undefined),
      setGridReference = useCallback(
        (element: LockedHTMLElement | null): void => {
          Reflect.set(gridReference, "current", gridElementFrom(element));
        },
        [],
      );
    return { gridReference, setGridReference };
  },
  useVirtualizedItems = function useVirtualizedItems(
    items: readonly DomainTypes.ShowcaseNode[],
    layoutKey: string,
  ): VirtualItems {
    const { gridReference, setGridReference } = useGridElementReference(),
      isEnabled = items.length > VIRTUALIZE_THRESHOLD,
      { gridWindow } = useShowcaseGridWindow({
        gridReference,
        isEnabled,
        items,
        layoutKey,
      });
    return {
      gridRef: setGridReference,
      gridWindow,
      visible: sliceVisibleItems(items, gridWindow),
    };
  },
  ShowcaseAddCardCell = function ShowcaseAddCardCell({
    grid,
  }: AddCardProperties): JSX.Element {
    const addHandler = useCallback((): void => {
      grid.onAdd(grid.parent);
    }, [grid]);
    return <ShowcaseAddCard onAdd={addHandler} />;
  },
  ShowcaseItemsGridShell = function ShowcaseItemsGridShell(
    properties: Readonly<GridShellProperties>,
  ): JSX.Element {
    return (
      <ShowcaseGrid
        catalogLayout={properties.grid.catalogLayout}
        gridRef={properties.gridRef}
        size={properties.grid.photoSize}
        virtualized={properties.gridWindow !== undefined}
      >
        {properties.children}
      </ShowcaseGrid>
    );
  },
  useGridContent = function useGridContent(
    grid: Readonly<ShowcaseCellGridProperties>,
    reorder: ShowcaseItemsGridContentProperties["reorder"],
  ): VirtualizedGridContent {
    const { gridWindow, gridRef, visible } = useVirtualizedItems(
        grid.items,
        gridLayoutKey(grid),
      ),
      renderItem = renderGridItem({ actions: reorder.actions, grid, reorder });
    return { gridRef, gridWindow, renderItem, visible };
  },
  GridItems = function GridItems(
    properties: Readonly<GridItemsProperties>,
  ): JSX.Element {
    const { grid, gridWindow, renderItem, visible } = properties;
    return (
      <>
        <GridSpacer height={gridWindow?.topSpacerHeight ?? 0} />
        {visible.map((item) => renderItem(item))}
        <GridSpacer height={gridWindow?.bottomSpacerHeight ?? 0} />
        <ShowcaseAddCardCell grid={grid} />
      </>
    );
  },
  ShowcaseItemsGridContent = function ShowcaseItemsGridContent(
    properties: ShowcaseItemsGridContentProperties,
  ): JSX.Element {
    const { grid, reorder } = properties,
      content = useGridContent(grid, reorder);
    return (
      <ShowcaseItemsGridShell
        grid={grid}
        gridRef={content.gridRef}
        gridWindow={content.gridWindow}
      >
        <GridItems grid={grid} {...content} />
      </ShowcaseItemsGridShell>
    );
  },
  showcaseItemsGridContentModule = {
    ShowcaseItemsGridContent,
  };

export default showcaseItemsGridContentModule;
