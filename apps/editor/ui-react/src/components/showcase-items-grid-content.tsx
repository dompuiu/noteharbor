"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseAddCard from "./showcase-add-card";
import ShowcaseGrid from "./showcase-grid";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderController from "../lib/showcase-reorder-controller";
import ShowcaseReorderableCell from "./showcase-reorderable-cell";
import ShowcaseSpringDrawer from "./showcase-spring-drawer";
import showcaseItemsGridActionsModule from "./showcase-items-grid-actions";
import showcaseItemsGridCardsModule from "./showcase-items-grid-cards";
import showcaseItemsGridMenuModule from "./showcase-items-grid-menu";

type ShowcaseItemsGridContentProperties =
  ShowcaseItemsGridTypes["ShowcaseItemsGridContentProperties"];
type ShowcaseCellProperties = ShowcaseItemsGridTypes["ShowcaseCellProperties"];
type ShowcaseNodeDrawerProperties =
  ShowcaseItemsGridTypes["ShowcaseNodeDrawerProperties"];
type ShowcaseCellContentProperties =
  ShowcaseItemsGridTypes["ShowcaseCellContentProperties"];
type ShowcaseGroupingCellContentProperties =
  ShowcaseItemsGridTypes["ShowcaseGroupingCellContentProperties"];
type ReorderableCellProperties = ComponentProps<typeof ShowcaseReorderableCell>;
type ReorderableCellAttributes = Omit<ReorderableCellProperties, "children">;
type SpringDrawerProperties = ComponentProps<typeof ShowcaseSpringDrawer>;

interface ShowcaseItemCellProperties {
  readonly cell: ReorderableCellAttributes;
  readonly children: ReorderableCellProperties["children"];
}

const { isCatalogEntry, isContainer, showcaseNodeLabel } =
    showcaseItemsGridActionsModule,
  { renderCatalogEntryCard, renderGroupingCard, renderNoteCard } =
    showcaseItemsGridCardsModule,
  { showcaseNodeMenu } = showcaseItemsGridMenuModule,
  springDrawerProperties = function springDrawerProperties(
    node: DomainTypes.ShowcaseNode,
    reorder: ShowcaseReorderController,
  ): SpringDrawerProperties {
    return {
      draggedId: reorder.draggedId,
      drawerTarget: reorder.drawerTarget,
      items: node.children,
      label: node.name,
      onDragOverInto: reorder.handleDrawerIntoDragOver,
      onDragOverRow: reorder.handleDrawerDragOver,
      onDragOverSurface: reorder.handleDrawerSurfaceDragOver,
      onDropInto: reorder.handleDrawerIntoDrop,
      onDropRow: reorder.handleDrawerDrop,
      onDropSurface: reorder.handleDrawerSurfaceDrop,
      parentId: node.id,
    };
  },
  ShowcaseNodeDrawer = function ShowcaseNodeDrawer({
    node,
    reorder,
  }: ShowcaseNodeDrawerProperties): JSX.Element | undefined {
    if (!isContainer(node) || reorder.drawerId !== node.id) {
      return undefined;
    }
    return <ShowcaseSpringDrawer {...springDrawerProperties(node, reorder)} />;
  },
  resolveCellReorder = function resolveCellReorder(
    grid: ShowcaseItemsGridContentProperties,
  ): ShowcaseReorderController | undefined {
    if (!grid.reorderEnabled) {
      return undefined;
    }
    return grid.reorder;
  },
  itemCellProperties = function itemCellProperties({
    grid,
    label,
    menu,
    node,
  }: Readonly<ShowcaseCellContentProperties>): ReorderableCellAttributes {
    return {
      embedded: true,
      label,
      menu,
      nodeId: node.id,
      reorder: resolveCellReorder(grid),
    };
  },
  groupingCellProperties = function groupingCellProperties({
    grid,
    isSpringing,
    label,
    menu,
    node,
  }: Readonly<ShowcaseGroupingCellContentProperties>): ReorderableCellAttributes {
    return {
      ...itemCellProperties({ grid, label, menu, node }),
      container: true,
      drawer: <ShowcaseNodeDrawer node={node} reorder={grid.reorder} />,
      springing: isSpringing,
      targetChildren: node.children,
    };
  },
  ShowcaseItemCell = function ShowcaseItemCell({
    cell,
    children,
  }: ShowcaseItemCellProperties): JSX.Element {
    return (
      <ShowcaseReorderableCell {...cell}>{children}</ShowcaseReorderableCell>
    );
  },
  ShowcaseCatalogCell = function ShowcaseCatalogCell({
    grid,
    node,
  }: ShowcaseCellProperties): JSX.Element {
    return (
      <ShowcaseItemCell
        cell={itemCellProperties({
          grid,
          label: showcaseNodeLabel(node),
          menu: showcaseNodeMenu(grid, node, { isShell: true }),
          node,
        })}
      >
        {renderCatalogEntryCard(grid, node)}
      </ShowcaseItemCell>
    );
  },
  ShowcaseNoteCell = function ShowcaseNoteCell({
    grid,
    node,
  }: ShowcaseCellProperties): JSX.Element {
    return (
      <ShowcaseItemCell
        cell={itemCellProperties({
          grid,
          label: showcaseNodeLabel(node),
          menu: showcaseNodeMenu(grid, node, {}),
          node,
        })}
      >
        {renderNoteCard(grid, node)}
      </ShowcaseItemCell>
    );
  },
  ShowcaseGroupingCell = function ShowcaseGroupingCell({
    grid,
    node,
  }: ShowcaseCellProperties): JSX.Element {
    const isSpringing =
      grid.reorderEnabled && grid.reorder.springId === node.id;
    return (
      <ShowcaseItemCell
        cell={groupingCellProperties({
          grid,
          isSpringing,
          label: node.name,
          menu: showcaseNodeMenu(grid, node, { isGrouping: true }),
          node,
        })}
      >
        {renderGroupingCard(grid, node, isSpringing)}
      </ShowcaseItemCell>
    );
  },
  ShowcaseGridItem = function ShowcaseGridItem({
    grid,
    node,
  }: ShowcaseCellProperties): JSX.Element | undefined {
    if (isCatalogEntry(node)) {
      return <ShowcaseCatalogCell grid={grid} node={node} />;
    }
    if (node.node_type === "grouping") {
      return <ShowcaseGroupingCell grid={grid} node={node} />;
    }
    if (node.node_type === "note") {
      return <ShowcaseNoteCell grid={grid} node={node} />;
    }
    return undefined;
  },
  renderGridItem = function renderGridItem(
    properties: ShowcaseItemsGridContentProperties,
  ): (item: DomainTypes.ShowcaseNode) => JSX.Element | undefined {
    return function renderItem(
      item: DomainTypes.ShowcaseNode,
    ): JSX.Element | undefined {
      const returnValue = (
        <ShowcaseGridItem grid={properties} key={item.id} node={item} />
      );
      return returnValue;
    };
  },
  ShowcaseItemsGridContent = function ShowcaseItemsGridContent(
    properties: ShowcaseItemsGridContentProperties,
  ): JSX.Element {
    const { catalogLayout, items, onAdd, parent, photoSize } = properties;
    return (
      <ShowcaseGrid catalogLayout={catalogLayout} size={photoSize}>
        {items.map(renderGridItem(properties))}
        <ShowcaseAddCard
          onAdd={() => {
            onAdd(parent);
          }}
        />
      </ShowcaseGrid>
    );
  },
  showcaseItemsGridContentModule = {
    ShowcaseItemsGridContent,
  };

export default showcaseItemsGridContentModule;
