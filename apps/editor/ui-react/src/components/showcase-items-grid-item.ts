import type { ComponentProps } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";
import type ShowcaseReorderController from "../lib/showcase-reorder-controller";
import type ShowcaseReorderableCell from "./showcase-reorderable-cell";
import type ShowcaseSpringDrawer from "./showcase-spring-drawer";

type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];
type ShowcaseGridItemProperties =
  ShowcaseItemsGridTypes["ShowcaseGridItemProperties"];
type ReorderActions = ShowcaseItemsGridTypes["ReorderActions"];
type ReorderDropTarget = ShowcaseItemsGridTypes["ReorderDropTarget"];
type ReorderDrawerTarget = ShowcaseItemsGridTypes["ReorderDrawerTarget"];
type ReorderPlacement = ShowcaseItemsGridTypes["ReorderPlacement"];
type ReorderableCellProperties = ComponentProps<typeof ShowcaseReorderableCell>;
type ReorderableCellAttributes = Omit<ReorderableCellProperties, "children">;
type ShowcaseReorderHandle = NonNullable<ReorderableCellProperties["reorder"]>;
type SpringDrawerProperties = ComponentProps<typeof ShowcaseSpringDrawer>;

interface CellReorderOptions {
  readonly actions: ReorderActions;
  readonly dropPlacement: ReorderPlacement | undefined;
  readonly isDragged: boolean;
  readonly isDrawerOpen: boolean;
  readonly nodeId: number;
}

interface CellPropertiesOptions {
  readonly label: string | undefined;
  readonly menu: LockedReactNode;
  readonly node: DomainTypes.ShowcaseNode;
  readonly reorder: ShowcaseReorderHandle | undefined;
}

interface GroupingCellPropertiesOptions extends CellPropertiesOptions {
  readonly drawer: LockedReactNode;
  readonly isSpringing: boolean;
}

interface GridItemOptions {
  readonly actions: ReorderActions;
  readonly grid: ShowcaseCellGridProperties;
  readonly node: DomainTypes.ShowcaseNode;
  readonly reorder: ShowcaseReorderController;
}

interface SpringDrawerInput {
  readonly actions: ReorderActions;
  readonly draggedId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly node: DomainTypes.ShowcaseNode;
}

const nodeIdIf = function nodeIdIf(
    isActive: boolean,
    nodeId: number,
  ): number | undefined {
    if (isActive) {
      return nodeId;
    }
    return undefined;
  },
  dropTargetFor = function dropTargetFor(
    placement: ReorderPlacement | undefined,
    nodeId: number,
  ): ReorderDropTarget | undefined {
    if (placement === undefined) {
      return undefined;
    }
    return { nodeId, placement };
  },
  buildCellReorderHandle = function buildCellReorderHandle(
    options: Readonly<CellReorderOptions>,
  ): ShowcaseReorderHandle {
    const { actions, dropPlacement, isDragged, isDrawerOpen, nodeId } = options;
    return {
      clear: actions.clear,
      draggedId: nodeIdIf(isDragged, nodeId),
      drawerId: nodeIdIf(isDrawerOpen, nodeId),
      dropTarget: dropTargetFor(dropPlacement, nodeId),
      handleDragLeave: actions.handleDragLeave,
      handleDragOver: actions.handleDragOver,
      handleDragStart: actions.handleDragStart,
      handleDrop: actions.handleDrop,
    };
  },
  cellReorderFor = function cellReorderFor(
    grid: Readonly<ShowcaseCellGridProperties>,
    options: Readonly<CellReorderOptions>,
  ): ShowcaseReorderHandle | undefined {
    if (!grid.reorderEnabled) {
      return undefined;
    }
    return buildCellReorderHandle(options);
  },
  cellReorderOptions = function cellReorderOptions(
    properties: Readonly<ShowcaseGridItemProperties>,
  ): CellReorderOptions {
    return {
      actions: properties.actions,
      dropPlacement: properties.dropPlacement,
      isDragged: properties.isDragged,
      isDrawerOpen: properties.isDrawerOpen,
      nodeId: properties.node.id,
    };
  },
  springDrawerProperties = function springDrawerProperties(
    input: Readonly<SpringDrawerInput>,
  ): SpringDrawerProperties {
    const { actions, node } = input;
    return {
      draggedId: input.draggedId,
      drawerTarget: input.drawerTarget,
      items: node.children,
      label: node.name,
      onDragOverInto: actions.handleDrawerIntoDragOver,
      onDragOverRow: actions.handleDrawerDragOver,
      onDragOverSurface: actions.handleDrawerSurfaceDragOver,
      onDropInto: actions.handleDrawerIntoDrop,
      onDropRow: actions.handleDrawerDrop,
      onDropSurface: actions.handleDrawerSurfaceDrop,
      parentId: node.id,
    };
  },
  itemCellProperties = function itemCellProperties(
    options: Readonly<CellPropertiesOptions>,
  ): ReorderableCellAttributes {
    return {
      embedded: true,
      label: options.label,
      menu: options.menu,
      nodeId: options.node.id,
      reorder: options.reorder,
    };
  },
  groupingCellProperties = function groupingCellProperties(
    options: Readonly<GroupingCellPropertiesOptions>,
  ): ReorderableCellAttributes {
    return {
      ...itemCellProperties(options),
      container: true,
      drawer: options.drawer,
      springing: options.isSpringing,
      targetChildren: options.node.children,
    };
  },
  cellDropPlacementFor = function cellDropPlacementFor(
    dropTarget: ReorderDropTarget | undefined,
    nodeId: number,
  ): ReorderPlacement | undefined {
    if (dropTarget?.nodeId === nodeId) {
      return dropTarget.placement;
    }
    return undefined;
  },
  drawerTargetFor = function drawerTargetFor(
    isDrawerOpen: boolean,
    drawerTarget: ReorderDrawerTarget | undefined,
  ): ReorderDrawerTarget | undefined {
    if (isDrawerOpen) {
      return drawerTarget;
    }
    return undefined;
  },
  drawerDraggedIdFor = function drawerDraggedIdFor(
    isDrawerOpen: boolean,
    draggedId: number | undefined,
  ): number | undefined {
    if (isDrawerOpen) {
      return draggedId;
    }
    return undefined;
  },
  gridItemProperties = function gridItemProperties(
    options: Readonly<GridItemOptions>,
  ): ShowcaseGridItemProperties {
    const { actions, grid, node, reorder } = options,
      isDrawerOpen =
        node.node_type === "grouping" && reorder.drawerId === node.id;
    return {
      actions,
      drawerDraggedId: drawerDraggedIdFor(isDrawerOpen, reorder.draggedId),
      drawerTarget: drawerTargetFor(isDrawerOpen, reorder.drawerTarget),
      dropPlacement: cellDropPlacementFor(reorder.dropTarget, node.id),
      grid,
      isDragged: reorder.draggedId === node.id,
      isDrawerOpen,
      isSpringing: grid.reorderEnabled && reorder.springId === node.id,
      node,
    };
  },
  showcaseItemsGridItemModule = {
    cellReorderFor,
    cellReorderOptions,
    gridItemProperties,
    groupingCellProperties,
    itemCellProperties,
    springDrawerProperties,
  };

export default showcaseItemsGridItemModule;
