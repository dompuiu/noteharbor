"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseGridItemMenu from "./showcase-grid-item-menu";
import type ShowcaseItemsGridTypes from "./showcase-items-grid-types";

type ShowcaseItemsGridContentProperties =
  ShowcaseItemsGridTypes["ShowcaseItemsGridContentProperties"];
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

const moveShowcaseNode = function moveShowcaseNode(
    grid: ShowcaseItemsGridContentProperties,
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ): void {
    const ids = grid.items.map((entry) => entry.id),
      index = ids.indexOf(node.id),
      nextIndex = index + direction;

    if (index === -1 || nextIndex < 0 || nextIndex >= ids.length) {
      return;
    }

    {
      const currentId = ids[index];
      ids[index] = ids[nextIndex];
      ids[nextIndex] = currentId;
    }
    grid.onReorder(grid.parent?.id ?? undefined, ids);
  },
  createMoveNode = function createMoveNode(
    grid: ShowcaseItemsGridContentProperties,
  ): (node: DomainTypes.ShowcaseNode, direction: number) => void {
    return (node, direction) => {
      moveShowcaseNode(grid, node, direction);
    };
  },
  menuCoreProperties = function menuCoreProperties(
    flags: ShowcaseNodeMenuFlags,
    grid: ShowcaseItemsGridContentProperties,
    node: DomainTypes.ShowcaseNode,
  ): MenuCoreProperties {
    return {
      canDuplicate: grid.canDuplicate,
      isGrouping: flags.isGrouping === true,
      isGroupingParent: grid.parent?.node_type === "grouping",
      isShell: flags.isShell === true,
      items: grid.items,
      moveNode: createMoveNode(grid),
      node,
      parent: grid.parent,
      reorderEnabled: grid.reorderEnabled,
    };
  },
  menuNoteProperties = function menuNoteProperties(
    grid: ShowcaseItemsGridContentProperties,
  ): MenuNoteProperties {
    return {
      onAddGroupingAfter: grid.onAddGroupingAfter,
      onAddNoteAfter: grid.onAddNoteAfter,
      onAddShellAfter: grid.onAddShellAfter,
      onClearCover: grid.onClearCover,
      onDuplicate: grid.onDuplicate,
      onEditNote: grid.onEditNote,
      onEditShell: grid.onEditShell,
      onMoveInto: grid.onMoveInto,
      onMoveOut: grid.onMoveOut,
    };
  },
  menuActionProperties = function menuActionProperties(
    grid: ShowcaseItemsGridContentProperties,
  ): MenuActionProperties {
    return {
      onOpenGrouping: grid.onOpenGrouping,
      onOpenShell: grid.onOpenShell,
      onOpenSiblings: grid.onOpenSiblings,
      onOwnershipToggle: grid.onOwnershipToggle,
      onRemove: grid.onRemove,
      onRenameGrouping: grid.onRenameGrouping,
      onReplaceNote: grid.onReplaceNote,
      onSetCover: grid.onSetCover,
    };
  },
  ShowcaseNodeMenu = function ShowcaseNodeMenu({
    flags,
    grid,
    node,
  }: ShowcaseNodeMenuProperties): JSX.Element {
    return (
      <ShowcaseGridItemMenu
        {...menuCoreProperties(flags, grid, node)}
        {...menuNoteProperties(grid)}
        {...menuActionProperties(grid)}
      />
    );
  },
  showcaseNodeMenu = function showcaseNodeMenu(
    grid: ShowcaseItemsGridContentProperties,
    node: DomainTypes.ShowcaseNode,
    flags: ShowcaseNodeMenuFlags,
  ): JSX.Element {
    return <ShowcaseNodeMenu flags={flags} grid={grid} node={node} />;
  },
  showcaseItemsGridMenuModule = {
    showcaseNodeMenu,
  };

export default showcaseItemsGridMenuModule;
