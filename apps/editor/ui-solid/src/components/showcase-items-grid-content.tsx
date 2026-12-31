/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-type-assertion -- Grid content owns virtualization, spacer rows, and the trailing add card. */
import { For, Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import ShowcaseAddCard from "./showcase-add-card";
import ShowcaseGrid from "./showcase-grid";
import type ShowcaseGridWindowTypes from "../lib/showcase-grid-window-types";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import showcaseGridMetricsModule from "../lib/showcase-grid-metrics";
import showcaseGridWindowModule from "../lib/use-showcase-grid-window";
import showcaseItemsGridCellModule from "./showcase-items-grid-cell";
import showcaseItemsGridItemModule from "./showcase-items-grid-item";

type GridWindowState = ShowcaseGridWindowTypes["GridWindowState"];
type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];
type ShowcaseItemsGridContentProperties =
  ShowcaseItemsGridTypes["ShowcaseItemsGridContentProperties"];

interface GridShellProperties {
  readonly children: ReadonlyContent;
  readonly grid: ShowcaseCellGridProperties;
  readonly gridRef: (element: LockedHTMLElement | null) => void;
  readonly gridWindow: GridWindowState | undefined;
}

interface GridItemsProperties {
  readonly grid: ShowcaseCellGridProperties;
  readonly gridWindow: GridWindowState | undefined;
  readonly reorder: ShowcaseItemsGridContentProperties["reorder"];
  readonly visible: readonly DomainTypes.ShowcaseNode[];
}

const { VIRTUALIZE_THRESHOLD } = showcaseGridMetricsModule,
  { ShowcaseGridItem } = showcaseItemsGridCellModule,
  {
    gridItemInteraction,
    gridItemPropertiesFromInteraction,
    isSameGridItemProperties,
  } = showcaseItemsGridItemModule,
  { useShowcaseGridWindow } = showcaseGridWindowModule,
  gridLayoutKeySolid = function gridLayoutKeySolid(
    gridSolid: Readonly<ShowcaseCellGridProperties>,
  ): string {
    return `${gridSolid.photoSize}|${gridSolid.catalogLayout}|${String(gridSolid.reorderEnabled)}`;
  },
  GridSpacer = function GridSpacer(properties: {
    readonly height: number;
  }): JSX.Element {
    return (
      <Show when={properties.height > 0}>
        <div
          aria-hidden="true"
          class="showcase-grid-spacer"
          style={{ "grid-column": "1 / -1", height: `${properties.height}px` }}
        />
      </Show>
    );
  },
  sliceVisibleItemsSolid = function sliceVisibleItemsSolid(
    itemsSolid: readonly DomainTypes.ShowcaseNode[],
    gridWindowSolid: GridWindowState | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (gridWindowSolid === undefined) {
      return itemsSolid;
    }
    return itemsSolid.slice(
      gridWindowSolid.startIndex,
      gridWindowSolid.endIndex,
    );
  },
  gridElementFromSolid = function gridElementFromSolid(
    elementSolid: LockedHTMLElement | null,
  ): LockedHTMLElement | undefined {
    if (elementSolid === null) {
      return undefined;
    }
    return elementSolid;
  },
  ShowcaseAddCardCell = function ShowcaseAddCardCell(properties: {
    readonly grid: ShowcaseCellGridProperties;
  }): JSX.Element {
    return (
      <ShowcaseAddCard
        onAdd={(): void => {
          properties.grid.onAdd(properties.grid.parent);
        }}
      />
    );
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
  GridItems = function GridItems(
    properties: Readonly<GridItemsProperties>,
  ): JSX.Element {
    return (
      <>
        <GridSpacer height={properties.gridWindow?.topSpacerHeight ?? 0} />
        <For each={properties.visible} keyed={(itemSolid) => itemSolid.id}>
          {(itemSolid) => {
            const itemProperties = createMemo(
              (): ShowcaseItemsGridTypes["ShowcaseGridItemProperties"] => {
                const nodeSolid = itemSolid();
                return gridItemPropertiesFromInteraction({
                  actions: properties.reorder.actions,
                  grid: properties.grid,
                  interaction: gridItemInteraction({
                    grid: properties.grid,
                    node: nodeSolid,
                    reorder: properties.reorder,
                  }),
                  node: nodeSolid,
                });
              },
              { equals: isSameGridItemProperties },
            );
            return (
              <ShowcaseGridItem
                actions={itemProperties().actions}
                drawerDraggedId={itemProperties().drawerDraggedId}
                drawerTarget={itemProperties().drawerTarget}
                dropPlacement={itemProperties().dropPlacement}
                grid={itemProperties().grid}
                isDragged={itemProperties().isDragged}
                isDrawerOpen={itemProperties().isDrawerOpen}
                isSpringing={itemProperties().isSpringing}
                node={itemProperties().node}
              />
            );
          }}
        </For>
        <GridSpacer height={properties.gridWindow?.bottomSpacerHeight ?? 0} />
        <ShowcaseAddCardCell grid={properties.grid} />
      </>
    );
  },
  ShowcaseItemsGridContent = function ShowcaseItemsGridContent(
    properties: ShowcaseItemsGridContentProperties,
  ): JSX.Element {
    const gridReference: LockedReferenceObject<LockedHTMLElement | undefined> =
        { current: undefined },
      setGridReference = function setGridReference(
        elementSolid: LockedHTMLElement | null,
      ): void {
        gridReference.current = gridElementFromSolid(elementSolid);
      },
      windowModel = useShowcaseGridWindow({
        gridReference,
        isEnabled: (): boolean =>
          properties.grid.items.length > VIRTUALIZE_THRESHOLD,
        items: (): readonly DomainTypes.ShowcaseNode[] => properties.grid.items,
        layoutKey: (): string => gridLayoutKeySolid(properties.grid),
      }),
      visible = createMemo(() =>
        sliceVisibleItemsSolid(properties.grid.items, windowModel.gridWindow),
      );
    return (
      <ShowcaseItemsGridShell
        grid={properties.grid}
        gridRef={setGridReference}
        gridWindow={windowModel.gridWindow}
      >
        <GridItems
          grid={properties.grid}
          gridWindow={windowModel.gridWindow}
          reorder={properties.reorder}
          visible={visible()}
        />
      </ShowcaseItemsGridShell>
    );
  },
  showcaseItemsGridContentModule = {
    ShowcaseItemsGridContent,
  };

export default showcaseItemsGridContentModule;
