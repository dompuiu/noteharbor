import {
  isCatalogEntry,
  isNoteNode,
  nodeCatalogState,
  showcaseNodeLabel,
} from "../lib/showcaseTree";
import { useShowcaseReorder } from "../lib/showcaseReorder";
import { ShowcaseAddCard } from "./ShowcaseAddCard";
import { ShowcaseCatalogCard } from "./ShowcaseCatalogCard";
import { ShowcaseGrid } from "./ShowcaseGrid";
import { ShowcaseGroupingCard } from "./ShowcaseGroupingCard";
import { ShowcaseItemMenu } from "./ShowcaseItemMenu";
import { ShowcaseReorderableCell } from "./ShowcaseReorderableCell";
import { ShowcaseSpringDrawer } from "./ShowcaseSpringDrawer";
import type { ShowcaseNode } from "../types/domain";
import type { ShowcaseGridActionProps } from "../types/showcase";

export interface ShowcaseItemsGridProps extends ShowcaseGridActionProps {
  parent: ShowcaseNode | undefined;
  items: ShowcaseNode[];
  onRenameGrouping: (node: ShowcaseNode) => void;
}

const isContainer = function isContainer(node: ShowcaseNode): boolean {
    return node.node_type === "grouping";
  },
  // One level's cards in the always-editable canvas. Every item is draggable and
  // Carries the same actions menu; the card body keeps its own presentation
  // Interaction (open, preview, ownership). A Category level renders this same
  // Grid under its header, so the drilled Grouping level and every Category
  // Section never drift.
  ShowcaseItemsGrid = function ShowcaseItemsGrid({
    parent,
    items,
    catalogLayout = "labels",
    photoSize,
    reorderEnabled = true,
    onReorder,
    onMove,
    onMoveOut,
    onDragState,
    onDuplicate,
    canDuplicate = false,
    onAdd,
    onAddNoteAfter,
    onAddGroupingAfter,
    onAddShellAfter,
    onEditShell,
    onEditNote,
    onReplaceNote,
    onOpenGrouping,
    onOpenNote,
    onOpenSiblings,
    onOpenShell,
    onOwnershipToggle,
    onPresent,
    onRemove,
    onRenameGrouping,
    onSetCover,
    onClearCover,
    onMoveInto,
  }: ShowcaseItemsGridProps) {
    const reorder = useShowcaseReorder({
        nodes: items,
        onDragState,
        onMove: (sourceId, parentId, position) => {
          void onMove(sourceId, parentId, position);
        },
        onReorder: (orderedIds) =>
          onReorder(parent?.id ?? undefined, orderedIds),
      }),
      isGroupingParent = parent?.node_type === "grouping";

    let drawerFor = function drawerFor(node: ShowcaseNode) {
        if (!isContainer(node) || reorder.drawerId !== node.id) {
          return undefined;
        }

        return (
          <ShowcaseSpringDrawer
            drawerTarget={reorder.drawerTarget}
            draggedId={reorder.draggedId}
            items={node.children}
            label={node.name}
            onDragOverSurface={reorder.handleDrawerSurfaceDragOver}
            onDragOverInto={reorder.handleDrawerIntoDragOver}
            onDragOverRow={reorder.handleDrawerDragOver}
            onDropSurface={reorder.handleDrawerSurfaceDrop}
            onDropInto={reorder.handleDrawerIntoDrop}
            onDropRow={reorder.handleDrawerDrop}
            parentId={node.id}
          />
        );
      },
      moveNode = function moveNode(node: ShowcaseNode, direction: number) {
        const ids = items.map((entry) => entry.id),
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
        onReorder(parent?.id ?? undefined, ids);
      },
      menuFor = function menuFor(
        node: ShowcaseNode,
        {
          isGrouping = false,
          isShell = false,
        }: { isGrouping?: boolean; isShell?: boolean } = {},
      ) {
        const index = items.findIndex((entry) => entry.id === node.id),
          label = showcaseNodeLabel(node),
          isNote = isNoteNode(node);
        let ownershipNote,
          catalogState,
          resolvedOnEditNote,
          resolvedOnMoveDown,
          resolvedOnMoveOut,
          resolvedOnMoveUp,
          resolvedOnMoveInto,
          resolvedOnDuplicate,
          resolvedOnReplaceNote,
          resolvedOnOpenSiblings,
          resolvedOnToggleOwned,
          resolvedOwned;
        if (isNote) {
          ownershipNote = node.note;
        } else {
          ownershipNote = undefined;
        }

        if (ownershipNote != undefined) {
          catalogState = nodeCatalogState(node);
        } else {
          catalogState = undefined;
        }

        if (ownershipNote && onEditNote) {
          resolvedOnEditNote = () => onEditNote(ownershipNote, node.id);
        } else {
          resolvedOnEditNote = undefined;
        }

        if (reorderEnabled) {
          resolvedOnMoveDown = () => moveNode(node, 1);
        } else {
          resolvedOnMoveDown = undefined;
        }

        if (reorderEnabled && isGroupingParent && onMoveOut) {
          resolvedOnMoveOut = () => onMoveOut(node);
        } else {
          resolvedOnMoveOut = undefined;
        }

        if (reorderEnabled) {
          resolvedOnMoveUp = () => moveNode(node, -1);
        } else {
          resolvedOnMoveUp = undefined;
        }

        if (reorderEnabled && onMoveInto) {
          resolvedOnMoveInto = () => onMoveInto(node);
        } else {
          resolvedOnMoveInto = undefined;
        }

        if (onDuplicate) {
          resolvedOnDuplicate = () => onDuplicate(node);
        } else {
          resolvedOnDuplicate = undefined;
        }

        if (onReplaceNote) {
          resolvedOnReplaceNote = () => onReplaceNote(node);
        } else {
          resolvedOnReplaceNote = undefined;
        }

        if (isNote && onOpenSiblings) {
          resolvedOnOpenSiblings = () => onOpenSiblings(node);
        } else {
          resolvedOnOpenSiblings = undefined;
        }

        if (catalogState) {
          resolvedOnToggleOwned = () =>
            onOwnershipToggle?.(
              ownershipNote,
              catalogState !== "owned",
              node.id,
            );
        } else {
          resolvedOnToggleOwned = undefined;
        }

        if (catalogState === "owned") {
          resolvedOwned = true;
        } else if (catalogState === "seen") {
          resolvedOwned = false;
        } else {
          resolvedOwned = undefined;
        }
        return (
          <ShowcaseItemMenu
            canClearCover={isGrouping && node.cover_note_id != undefined}
            canDuplicate={canDuplicate}
            canSetCover={isGroupingParent}
            isGrouping={isGrouping}
            isNote={isNote}
            isShell={isShell}
            label={label || "item"}
            onAddCatalogShell={() => onAddShellAfter(parent, node)}
            onAddGrouping={() => onAddGroupingAfter(parent, node)}
            onAddNote={() => onAddNoteAfter(parent, node)}
            onClearCover={() => onClearCover(node)}
            canMoveDown={index !== -1 && index < items.length - 1}
            canMoveUp={index > 0}
            onEditDetails={() => onEditShell(node)}
            onEditNote={resolvedOnEditNote}
            onMoveDown={resolvedOnMoveDown}
            onMoveOut={resolvedOnMoveOut}
            onMoveUp={resolvedOnMoveUp}
            onMoveInto={resolvedOnMoveInto}
            onOpen={() => onOpenGrouping(node)}
            onDuplicate={resolvedOnDuplicate}
            onRemove={() => onRemove(node)}
            onRename={() => onRenameGrouping(node)}
            onReplaceShell={() => onOpenShell(node)}
            onReplaceNote={resolvedOnReplaceNote}
            onOpenSiblings={resolvedOnOpenSiblings}
            siblingCount={node.sibling_count ?? 0}
            onSetCover={() => onSetCover(node)}
            onToggleOwned={resolvedOnToggleOwned}
            owned={resolvedOwned}
            showCoverActions={!isGrouping && isGroupingParent}
          />
        );
      };

    return (
      <ShowcaseGrid catalogLayout={catalogLayout} size={photoSize}>
        {items.map((node) => {
          if (isCatalogEntry(node)) {
            let resolvedReorder;
            if (reorderEnabled) {
              resolvedReorder = reorder;
            } else {
              resolvedReorder = undefined;
            }
            return (
              <ShowcaseReorderableCell
                embedded
                key={node.id}
                label={showcaseNodeLabel(node)}
                menu={menuFor(node, { isShell: true })}
                nodeId={node.id}
                reorder={resolvedReorder}
              >
                {({ grip, menu }) => (
                  <ShowcaseCatalogCard
                    grip={grip}
                    layout={catalogLayout}
                    menu={menu}
                    node={node}
                    onOpenFinder={onOpenShell}
                    onPresent={onPresent}
                    onToggleOwned={onOwnershipToggle}
                  />
                )}
              </ShowcaseReorderableCell>
            );
          }

          if (node.node_type === "grouping") {
            let resolvedDrawer, resolvedReorder2;
            if (reorderEnabled) {
              resolvedDrawer = drawerFor(node);
            } else {
              resolvedDrawer = undefined;
            }

            if (reorderEnabled) {
              resolvedReorder2 = reorder;
            } else {
              resolvedReorder2 = undefined;
            }
            return (
              <ShowcaseReorderableCell
                embedded
                key={node.id}
                label={node.name}
                menu={menuFor(node, { isGrouping: true })}
                nodeId={node.id}
                container
                drawer={resolvedDrawer}
                reorder={resolvedReorder2}
                springing={reorderEnabled && reorder.springId === node.id}
                targetChildren={node.children}
              >
                {({ grip, menu }) => (
                  <ShowcaseGroupingCard
                    grip={grip}
                    layout={catalogLayout}
                    menu={menu}
                    node={node}
                    onOpen={() => onOpenGrouping(node)}
                    springing={reorderEnabled && reorder.springId === node.id}
                  />
                )}
              </ShowcaseReorderableCell>
            );
          }

          if (node.node_type === "note") {
            let resolvedReorder3;
            if (reorderEnabled) {
              resolvedReorder3 = reorder;
            } else {
              resolvedReorder3 = undefined;
            }
            return (
              <ShowcaseReorderableCell
                embedded
                key={node.id}
                label={showcaseNodeLabel(node)}
                menu={menuFor(node)}
                nodeId={node.id}
                reorder={resolvedReorder3}
              >
                {({ grip, menu }) => (
                  <ShowcaseCatalogCard
                    grip={grip}
                    layout={catalogLayout}
                    menu={menu}
                    node={node}
                    onOpenNote={onOpenNote}
                    onOpenSiblings={onOpenSiblings}
                    onPresent={onPresent}
                    onToggleOwned={onOwnershipToggle}
                  />
                )}
              </ShowcaseReorderableCell>
            );
          }

          return undefined;
        })}
        <ShowcaseAddCard onAdd={() => onAdd(parent)} />
      </ShowcaseGrid>
    );
  };

export { ShowcaseItemsGrid };
