import { type ComponentProps, type JSX, memo } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderController from "../lib/showcase-reorder-controller";
import ShowcaseReorderableCell from "./showcase-reorderable-cell";
import ShowcaseSpringDrawer from "./showcase-spring-drawer";
import showcaseItemsGridActionsModule from "./showcase-items-grid-actions";
import showcaseItemsGridCardsModule from "./showcase-items-grid-cards";
import showcaseItemsGridItemModule from "./showcase-items-grid-item";
import showcaseItemsGridMenuModule from "./showcase-items-grid-menu";

type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];
type ShowcaseGridItemProperties =
  ShowcaseItemsGridTypes["ShowcaseGridItemProperties"];
type ReorderActions = ShowcaseItemsGridTypes["ReorderActions"];
type ReorderDrawerTarget = ShowcaseItemsGridTypes["ReorderDrawerTarget"];
type ReorderableCellProperties = ComponentProps<typeof ShowcaseReorderableCell>;
type ReorderableCellAttributes = Omit<ReorderableCellProperties, "children">;

interface ShowcaseItemCellProperties {
  readonly cell: ReorderableCellAttributes;
  readonly children: ReorderableCellProperties["children"];
}

interface ShowcaseNodeDrawerProperties {
  readonly actions: ReorderActions;
  readonly draggedId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly node: DomainTypes.ShowcaseNode;
}

interface GridItemListOptions {
  readonly actions: ReorderActions;
  readonly grid: ShowcaseCellGridProperties;
  readonly reorder: ShowcaseReorderController;
}

const reportShowcaseCardRender = function reportShowcaseCardRender(
    nodeId: number,
  ): void {
    if (!import.meta.env.DEV) {
      return;
    }
    const performanceRows = (
      globalThis as typeof globalThis & {
        __noteHarborPerformanceRows?: Set<number>;
      }
    ).__noteHarborPerformanceRows;
    performanceRows?.add(nodeId);
  },
  { isCatalogEntry, isContainer, showcaseNodeLabel } =
    showcaseItemsGridActionsModule,
  { renderCatalogEntryCard, renderGroupingCard, renderNoteCard } =
    showcaseItemsGridCardsModule,
  {
    cellReorderFor,
    cellReorderOptions,
    gridItemProperties,
    groupingCellProperties,
    itemCellProperties,
    springDrawerProperties,
  } = showcaseItemsGridItemModule,
  { showcaseNodeMenu } = showcaseItemsGridMenuModule,
  ShowcaseNodeDrawer = function ShowcaseNodeDrawer(
    properties: Readonly<ShowcaseNodeDrawerProperties>,
  ): JSX.Element | undefined {
    if (!isContainer(properties.node)) {
      return undefined;
    }
    return (
      <ShowcaseSpringDrawer
        {...springDrawerProperties({
          actions: properties.actions,
          draggedId: properties.draggedId,
          drawerTarget: properties.drawerTarget,
          node: properties.node,
        })}
      />
    );
  },
  drawerElementFor = function drawerElementFor(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element | undefined {
    if (!properties.isDrawerOpen || !isContainer(properties.node)) {
      return undefined;
    }
    return (
      <ShowcaseNodeDrawer
        actions={properties.actions}
        draggedId={properties.drawerDraggedId}
        drawerTarget={properties.drawerTarget}
        node={properties.node}
      />
    );
  },
  ShowcaseItemCell = function ShowcaseItemCell({
    cell,
    children,
  }: ShowcaseItemCellProperties): JSX.Element {
    return (
      <ShowcaseReorderableCell {...cell}>{children}</ShowcaseReorderableCell>
    );
  },
  ShowcaseCatalogCell = function ShowcaseCatalogCell(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    const { grid, node } = properties,
      cell = itemCellProperties({
        label: showcaseNodeLabel(node),
        menu: showcaseNodeMenu(grid, node, { isShell: true }),
        node,
        reorder: cellReorderFor(grid, cellReorderOptions(properties)),
      });
    return (
      <ShowcaseItemCell cell={cell}>
        {renderCatalogEntryCard(grid, node)}
      </ShowcaseItemCell>
    );
  },
  ShowcaseNoteCell = function ShowcaseNoteCell(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    const { grid, node } = properties,
      cell = itemCellProperties({
        label: showcaseNodeLabel(node),
        menu: showcaseNodeMenu(grid, node, {}),
        node,
        reorder: cellReorderFor(grid, cellReorderOptions(properties)),
      });
    return (
      <ShowcaseItemCell cell={cell}>
        {renderNoteCard(grid, node)}
      </ShowcaseItemCell>
    );
  },
  ShowcaseGroupingCell = function ShowcaseGroupingCell(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element {
    const { grid, isSpringing, node } = properties,
      cell = groupingCellProperties({
        drawer: drawerElementFor(properties),
        isSpringing,
        label: node.name,
        menu: showcaseNodeMenu(grid, node, { isGrouping: true }),
        node,
        reorder: cellReorderFor(grid, cellReorderOptions(properties)),
      });
    return (
      <ShowcaseItemCell cell={cell}>
        {renderGroupingCard(grid, node, isSpringing)}
      </ShowcaseItemCell>
    );
  },
  ShowcaseGridItemRender = function ShowcaseGridItemRender(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): JSX.Element | undefined {
    reportShowcaseCardRender(properties.node.id);
    if (isCatalogEntry(properties.node)) {
      return <ShowcaseCatalogCell {...properties} />;
    }
    if (properties.node.node_type === "grouping") {
      return <ShowcaseGroupingCell {...properties} />;
    }
    if (properties.node.node_type === "note") {
      return <ShowcaseNoteCell {...properties} />;
    }
    return undefined;
  },
  ShowcaseGridItem = memo(ShowcaseGridItemRender),
  renderGridItem = function renderGridItem(
    options: Readonly<GridItemListOptions>,
  ): (item: DomainTypes.ShowcaseNode) => JSX.Element | undefined {
    return function renderItem(
      item: DomainTypes.ShowcaseNode,
    ): JSX.Element | undefined {
      const returnValue = (
        <ShowcaseGridItem
          key={item.id}
          {...gridItemProperties({
            actions: options.actions,
            grid: options.grid,
            node: item,
            reorder: options.reorder,
          })}
        />
      );
      return returnValue;
    };
  },
  showcaseItemsGridCellModule = {
    renderGridItem,
  };

export default showcaseItemsGridCellModule;
