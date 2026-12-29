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
  { gridItemProperties } = showcaseItemsGridItemModule,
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
  isContentFunctionSolid = function isContentFunctionSolid(
    contentSolid: ReadonlyContent,
  ): contentSolid is () => ReadonlyContent {
    return typeof contentSolid === "function";
  },
  resolveContentSolid = function resolveContentSolid(
    contentSolid: ReadonlyContent,
  ): ReadonlyContent {
    let resolvedSolid = contentSolid;
    while (isContentFunctionSolid(resolvedSolid)) {
      resolvedSolid = resolvedSolid();
    }
    if (Array.isArray(resolvedSolid)) {
      return resolvedSolid.map((entrySolid: ReadonlyContent): ReadonlyContent =>
        resolveContentSolid(entrySolid),
      );
    }
    return resolvedSolid;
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
  GridItemEntry = function GridItemEntry(properties: {
    readonly actions: ShowcaseItemsGridTypes["ReorderActions"];
    readonly grid: ShowcaseCellGridProperties;
    readonly node: DomainTypes.ShowcaseNode;
    readonly reorder: ShowcaseItemsGridContentProperties["reorder"];
  }): JSX.Element {
    const itemProperties = createMemo(() => {
      return gridItemProperties({
        actions: properties.actions,
        grid: properties.grid,
        node: properties.node,
        reorder: properties.reorder,
      });
    });
    const itemContent = createMemo((): ReadonlyContent => {
      const itemElement = <ShowcaseGridItem {...itemProperties()} />;
      return resolveContentSolid(itemElement);
    });
    return itemContent as unknown as JSX.Element;
  },
  GridItems = function GridItems(
    properties: Readonly<GridItemsProperties>,
  ): JSX.Element {
    return (
      <>
        <GridSpacer height={properties.gridWindow?.topSpacerHeight ?? 0} />
        <For each={properties.visible} keyed={(itemSolid) => itemSolid.id}>
          {(itemSolid) => {
            return (
              <GridItemEntry
                actions={properties.reorder.actions}
                grid={properties.grid}
                node={itemSolid()}
                reorder={properties.reorder}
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
