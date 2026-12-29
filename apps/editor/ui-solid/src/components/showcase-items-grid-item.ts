/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, unicorn-js/no-adjacent-block-comments -- The showcase-items-grid-item module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { ComponentProps } from "solid-js";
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
  readonly menu: ReadonlyContent;
  /* jscpd:ignore-end */
  readonly node: DomainTypes.ShowcaseNode;
  readonly reorder: ShowcaseReorderHandle | undefined;
}

interface GroupingCellPropertiesOptions extends CellPropertiesOptions {
  readonly drawer: ReadonlyContent;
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

const nodeIdIfSolid = function nodeIdIfSolid(
    isActiveSolid: boolean,
    nodeIdSolid: number,
  ): number | undefined {
    if (isActiveSolid) {
      return nodeIdSolid;
    }
    return undefined;
  },
  dropTargetForSolid = function dropTargetForSolid(
    placementSolid: ReorderPlacement | undefined,
    nodeIdSolid: number,
  ): ReorderDropTarget | undefined {
    if (placementSolid === undefined) {
      return undefined;
    }
    return { nodeId: nodeIdSolid, placement: placementSolid };
  },
  buildCellReorderHandleSolid = function buildCellReorderHandleSolid(
    optionsSolid: Readonly<CellReorderOptions>,
  ): ShowcaseReorderHandle {
    const {
      actions: actionsSolid,
      dropPlacement: dropPlacementSolid,
      isDragged: isDraggedSolid,
      isDrawerOpen: isDrawerOpenSolid,
      nodeId: nodeIdSolid,
    } = optionsSolid;
    return {
      clear: actionsSolid.clear,
      draggedId: nodeIdIfSolid(isDraggedSolid, nodeIdSolid),
      drawerId: nodeIdIfSolid(isDrawerOpenSolid, nodeIdSolid),
      dropTarget: dropTargetForSolid(dropPlacementSolid, nodeIdSolid),
      handleDragLeave: actionsSolid.handleDragLeave,
      handleDragOver: actionsSolid.handleDragOver,
      handleDragStart: actionsSolid.handleDragStart,
      handleDrop: actionsSolid.handleDrop,
    };
  },
  cellReorderForSolid = function cellReorderForSolid(
    gridSolid: Readonly<ShowcaseCellGridProperties>,
    optionsSolid: Readonly<CellReorderOptions>,
  ): ShowcaseReorderHandle | undefined {
    if (!gridSolid.reorderEnabled) {
      return undefined;
    }
    return buildCellReorderHandleSolid(optionsSolid);
  },
  cellReorderOptionsSolid = function cellReorderOptionsSolid(
    propertiesSolid: Readonly<ShowcaseGridItemProperties>,
  ): CellReorderOptions {
    return {
      actions: propertiesSolid.actions,
      dropPlacement: propertiesSolid.dropPlacement,
      isDragged: propertiesSolid.isDragged,
      isDrawerOpen: propertiesSolid.isDrawerOpen,
      nodeId: propertiesSolid.node.id,
    };
  },
  springDrawerPropertiesSolid = function springDrawerPropertiesSolid(
    inputSolid: Readonly<SpringDrawerInput>,
  ): SpringDrawerProperties {
    const { actions: actionsSolid, node: nodeSolid } = inputSolid;
    return {
      draggedId: inputSolid.draggedId,
      drawerTarget: inputSolid.drawerTarget,
      items: nodeSolid.children,
      label: nodeSolid.name,
      onDragOverInto: actionsSolid.handleDrawerIntoDragOver,
      onDragOverRow: actionsSolid.handleDrawerDragOver,
      onDragOverSurface: actionsSolid.handleDrawerSurfaceDragOver,
      onDropInto: actionsSolid.handleDrawerIntoDrop,
      onDropRow: actionsSolid.handleDrawerDrop,
      onDropSurface: actionsSolid.handleDrawerSurfaceDrop,
      parentId: nodeSolid.id,
    };
  },
  itemCellPropertiesSolid = function itemCellPropertiesSolid(
    optionsSolid: Readonly<CellPropertiesOptions>,
  ): ReorderableCellAttributes {
    return {
      embedded: true,
      label: optionsSolid.label,
      menu: optionsSolid.menu,
      nodeId: optionsSolid.node.id,
      reorder: optionsSolid.reorder,
    };
  },
  groupingCellPropertiesSolid = function groupingCellPropertiesSolid(
    optionsSolid: Readonly<GroupingCellPropertiesOptions>,
  ): ReorderableCellAttributes {
    return {
      ...itemCellPropertiesSolid(optionsSolid),
      container: true,
      drawer: optionsSolid.drawer,
      springing: optionsSolid.isSpringing,
      targetChildren: optionsSolid.node.children,
    };
  },
  cellDropPlacementForSolid = function cellDropPlacementForSolid(
    dropTargetSolid: ReorderDropTarget | undefined,
    nodeIdSolid: number,
  ): ReorderPlacement | undefined {
    if (dropTargetSolid?.nodeId === nodeIdSolid) {
      return dropTargetSolid.placement;
    }
    return undefined;
  },
  drawerTargetForSolid = function drawerTargetForSolid(
    isDrawerOpenSolid: boolean,
    drawerTargetSolid: ReorderDrawerTarget | undefined,
  ): ReorderDrawerTarget | undefined {
    if (isDrawerOpenSolid) {
      return drawerTargetSolid;
    }
    return undefined;
  },
  drawerDraggedIdForSolid = function drawerDraggedIdForSolid(
    isDrawerOpenSolid: boolean,
    draggedIdSolid: number | undefined,
  ): number | undefined {
    if (isDrawerOpenSolid) {
      return draggedIdSolid;
    }
    return undefined;
  },
  gridItemPropertiesSolid = function gridItemPropertiesSolid(
    optionsSolid: Readonly<GridItemOptions>,
  ): ShowcaseGridItemProperties {
    const {
        actions: actionsSolid,
        grid: gridSolid,
        node: nodeSolid,
        reorder: reorderSolid,
      } = optionsSolid,
      isDrawerOpenSolid =
        nodeSolid.node_type === "grouping" &&
        reorderSolid.drawerId === nodeSolid.id;
    return {
      actions: actionsSolid,
      drawerDraggedId: drawerDraggedIdForSolid(
        isDrawerOpenSolid,
        reorderSolid.draggedId,
      ),
      drawerTarget: drawerTargetForSolid(
        isDrawerOpenSolid,
        reorderSolid.drawerTarget,
      ),
      dropPlacement: cellDropPlacementForSolid(
        reorderSolid.dropTarget,
        nodeSolid.id,
      ),
      grid: gridSolid,
      isDragged: reorderSolid.draggedId === nodeSolid.id,
      isDrawerOpen: isDrawerOpenSolid,
      isSpringing:
        gridSolid.reorderEnabled && reorderSolid.springId === nodeSolid.id,
      node: nodeSolid,
    };
  },
  showcaseItemsGridItemModuleSolid = {
    cellReorderFor: cellReorderForSolid,
    cellReorderOptions: cellReorderOptionsSolid,
    gridItemProperties: gridItemPropertiesSolid,
    groupingCellProperties: groupingCellPropertiesSolid,
    itemCellProperties: itemCellPropertiesSolid,
    springDrawerProperties: springDrawerPropertiesSolid,
  };

export default showcaseItemsGridItemModuleSolid;
