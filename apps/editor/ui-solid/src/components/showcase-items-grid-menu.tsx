/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Grid menu adapts grid action callbacks and node flags into the grid item menu. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { ComponentProps } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import ShowcaseGridItemMenu from "./showcase-grid-item-menu";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";

type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];
type ShowcaseNodeMenuFlags = ShowcaseItemsGridTypes["ShowcaseNodeMenuFlags"];
type ShowcaseNodeMenuProperties =
  ShowcaseItemsGridTypes["ShowcaseNodeMenuProperties"];
type GridItemMenuProperties = ComponentProps<typeof ShowcaseGridItemMenu>;
type MenuCoreProperties = Pick<
  GridItemMenuProperties,
  | "canDuplicate"
  | "isGrouping"
  | "isGroupingParent"
  | "isShell"
  | "items"
  | "moveNode"
  | "node"
  | "parent"
  | "reorderEnabled"
>;
type MenuNoteProperties = Pick<
  GridItemMenuProperties,
  | "onAddGroupingAfter"
  | "onAddNoteAfter"
  | "onAddShellAfter"
  | "onClearCover"
  | "onDuplicate"
  | "onEditNote"
  | "onEditShell"
  | "onMoveInto"
  | "onMoveOut"
>;
type MenuActionProperties = Pick<
  GridItemMenuProperties,
  | "onOpenGrouping"
  | "onOpenShell"
  | "onOpenSiblings"
  | "onOwnershipToggle"
  | "onRemove"
  | "onRenameGrouping"
  | "onReplaceNote"
  | "onSetCover"
>;

const moveShowcaseNodeSolid = function moveShowcaseNodeSolid(
    /* jscpd:ignore-end */
    gridSolid: ShowcaseCellGridProperties,
    nodeSolid: DomainTypes.ShowcaseNode,
    directionSolid: number,
  ): void {
    const idsSolid = gridSolid.items.map((entrySolid) => entrySolid.id),
      indexSolid = idsSolid.indexOf(nodeSolid.id),
      nextIndexSolid = indexSolid + directionSolid;

    if (
      indexSolid === -1 ||
      nextIndexSolid < 0 ||
      nextIndexSolid >= idsSolid.length
    ) {
      return;
    }

    {
      const currentIdSolid = idsSolid[indexSolid];
      idsSolid[indexSolid] = idsSolid[nextIndexSolid];
      idsSolid[nextIndexSolid] = currentIdSolid;
    }
    gridSolid.onReorder(gridSolid.parent?.id ?? undefined, idsSolid);
  },
  createMoveNodeSolid = function createMoveNodeSolid(
    gridSolid: ShowcaseCellGridProperties,
  ): (nodeSolid: DomainTypes.ShowcaseNode, directionSolid: number) => void {
    return (nodeSolid, directionSolid) => {
      moveShowcaseNodeSolid(gridSolid, nodeSolid, directionSolid);
    };
  },
  menuCorePropertiesSolid = function menuCorePropertiesSolid(
    flagsSolid: ShowcaseNodeMenuFlags,
    gridSolid: ShowcaseCellGridProperties,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): MenuCoreProperties {
    return {
      canDuplicate: gridSolid.canDuplicate,
      isGrouping: flagsSolid.isGrouping === true,
      isGroupingParent: gridSolid.parent?.node_type === "grouping",
      isShell: flagsSolid.isShell === true,
      items: gridSolid.items,
      moveNode: createMoveNodeSolid(gridSolid),
      node: nodeSolid,
      parent: gridSolid.parent,
      reorderEnabled: gridSolid.reorderEnabled,
    };
  },
  menuNotePropertiesSolid = function menuNotePropertiesSolid(
    gridSolid: ShowcaseCellGridProperties,
  ): MenuNoteProperties {
    return {
      onAddGroupingAfter: gridSolid.onAddGroupingAfter,
      onAddNoteAfter: gridSolid.onAddNoteAfter,
      onAddShellAfter: gridSolid.onAddShellAfter,
      onClearCover: gridSolid.onClearCover,
      onDuplicate: gridSolid.onDuplicate,
      onEditNote: gridSolid.onEditNote,
      onEditShell: gridSolid.onEditShell,
      onMoveInto: gridSolid.onMoveInto,
      onMoveOut: gridSolid.onMoveOut,
    };
  },
  menuActionPropertiesSolid = function menuActionPropertiesSolid(
    gridSolid: ShowcaseCellGridProperties,
  ): MenuActionProperties {
    return {
      onOpenGrouping: gridSolid.onOpenGrouping,
      onOpenShell: gridSolid.onOpenShell,
      onOpenSiblings: gridSolid.onOpenSiblings,
      onOwnershipToggle: gridSolid.onOwnershipToggle,
      onRemove: gridSolid.onRemove,
      onRenameGrouping: gridSolid.onRenameGrouping,
      onReplaceNote: gridSolid.onReplaceNote,
      onSetCover: gridSolid.onSetCover,
    };
  },
  ShowcaseNodeMenu = function ShowcaseNodeMenu(
    properties: ShowcaseNodeMenuProperties,
  ): JSX.Element {
    return (
      <ShowcaseGridItemMenu
        {...menuCorePropertiesSolid(
          properties.flags,
          properties.grid,
          properties.node,
        )}
        {...menuNotePropertiesSolid(properties.grid)}
        {...menuActionPropertiesSolid(properties.grid)}
      />
    );
  },
  showcaseNodeMenuSolid = function showcaseNodeMenuSolid(
    gridSolid: ShowcaseCellGridProperties,
    nodeSolid: DomainTypes.ShowcaseNode,
    flagsSolid: ShowcaseNodeMenuFlags,
  ): JSX.Element {
    return (
      <ShowcaseNodeMenu flags={flagsSolid} grid={gridSolid} node={nodeSolid} />
    );
  },
  showcaseItemsGridMenuModule = {
    showcaseNodeMenu: showcaseNodeMenuSolid,
  };

export default showcaseItemsGridMenuModule;
