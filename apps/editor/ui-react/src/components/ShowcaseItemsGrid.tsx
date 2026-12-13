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
import type { Note, ShowcaseNode } from "../types/domain";

export interface ShowcaseItemsGridProps {
  parent: ShowcaseNode | null;
  items: ShowcaseNode[];
  catalogLayout?: string;
  photoSize: string;
  reorderEnabled?: boolean;
  onReorder: (parentId: number | null, orderedIds: number[]) => void;
  onMove: (
    sourceId: number,
    parentId: number | null,
    position: number,
  ) => Promise<boolean> | void;
  onMoveOut?: (node: ShowcaseNode) => void;
  onDragState?: (state: unknown) => void;
  onDuplicate?: (node: ShowcaseNode) => void;
  canDuplicate?: boolean;
  onAdd: (parent: ShowcaseNode | null) => void;
  onAddNoteAfter: (parent: ShowcaseNode | null, node: ShowcaseNode) => void;
  onAddGroupingAfter: (parent: ShowcaseNode | null, node: ShowcaseNode) => void;
  onAddShellAfter: (parent: ShowcaseNode | null, node: ShowcaseNode) => void;
  onEditShell: (node: ShowcaseNode) => void;
  onEditNote?: (note: Note, nodeId: number) => void;
  onReplaceNote?: (node: ShowcaseNode) => void;
  onOpenGrouping: (node: ShowcaseNode) => void;
  onOpenNote: (node: ShowcaseNode, side: "front" | "back") => void;
  onOpenSiblings?: (node: ShowcaseNode) => void;
  onOpenShell: (node: ShowcaseNode) => void;
  onOwnershipToggle?: (
    note: Note | null,
    owned: boolean,
    nodeId: number,
  ) => void;
  onPresent?: (node: ShowcaseNode) => void;
  onRemove: (node: ShowcaseNode) => void;
  onRenameGrouping: (node: ShowcaseNode) => void;
  onSetCover: (node: ShowcaseNode) => void;
  onClearCover: (node: ShowcaseNode) => void;
  onMoveInto?: (node: ShowcaseNode) => void;
}

function isContainer(node: ShowcaseNode): boolean {
  return node.node_type === "grouping";
}

// One level's cards in the always-editable canvas. Every item is draggable and
// carries the same actions menu; the card body keeps its own presentation
// interaction (open, preview, ownership). A Category level renders this same
// grid under its header, so the drilled Grouping level and every Category
// section never drift.
function ShowcaseItemsGrid({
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
    onReorder: (orderedIds) => onReorder(parent?.id ?? null, orderedIds),
    onMove: (sourceId, parentId, position) => {
      void onMove(sourceId, parentId, position);
    },
  });
  const isGroupingParent = parent?.node_type === "grouping";

  function drawerFor(node: ShowcaseNode) {
    if (!isContainer(node) || reorder.drawerId !== node.id) {
      return null;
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
  }

  function moveNode(node: ShowcaseNode, direction: number) {
    const ids = items.map((entry) => entry.id);
    const index = ids.indexOf(node.id);
    const nextIndex = index + direction;

    if (index < 0 || nextIndex < 0 || nextIndex >= ids.length) {
      return;
    }

    [ids[index], ids[nextIndex]] = [ids[nextIndex], ids[index]];
    onReorder(parent?.id ?? null, ids);
  }

  function menuFor(
    node: ShowcaseNode,
    {
      isGrouping = false,
      isShell = false,
    }: { isGrouping?: boolean; isShell?: boolean } = {},
  ) {
    const index = items.findIndex((entry) => entry.id === node.id);
    const label = showcaseNodeLabel(node);
    const isNote = isNoteNode(node);
    const ownershipNote = isNote ? node.note : null;
    const catalogState = ownershipNote != null ? nodeCatalogState(node) : null;

    return (
      <ShowcaseItemMenu
        canClearCover={isGrouping && node.cover_note_id != null}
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
        canMoveDown={index >= 0 && index < items.length - 1}
        canMoveUp={index > 0}
        onEditDetails={() => onEditShell(node)}
        onEditNote={
          ownershipNote && onEditNote
            ? () => onEditNote(ownershipNote, node.id)
            : undefined
        }
        onMoveDown={reorderEnabled ? () => moveNode(node, 1) : undefined}
        onMoveOut={
          reorderEnabled && isGroupingParent && onMoveOut
            ? () => onMoveOut(node)
            : undefined
        }
        onMoveUp={reorderEnabled ? () => moveNode(node, -1) : undefined}
        onMoveInto={
          reorderEnabled && onMoveInto ? () => onMoveInto(node) : undefined
        }
        onOpen={() => onOpenGrouping(node)}
        onDuplicate={onDuplicate ? () => onDuplicate(node) : undefined}
        onRemove={() => onRemove(node)}
        onRename={() => onRenameGrouping(node)}
        onReplaceShell={() => onOpenShell(node)}
        onReplaceNote={onReplaceNote ? () => onReplaceNote(node) : undefined}
        onOpenSiblings={
          isNote && onOpenSiblings ? () => onOpenSiblings(node) : undefined
        }
        siblingCount={node.sibling_count ?? 0}
        onSetCover={() => onSetCover(node)}
        onToggleOwned={
          catalogState
            ? () =>
                onOwnershipToggle?.(
                  ownershipNote,
                  catalogState !== "owned",
                  node.id,
                )
            : undefined
        }
        owned={
          catalogState === "owned"
            ? true
            : catalogState === "seen"
              ? false
              : null
        }
        showCoverActions={!isGrouping && isGroupingParent}
      />
    );
  }

  return (
    <ShowcaseGrid catalogLayout={catalogLayout} size={photoSize}>
      {items.map((node) => {
        if (isCatalogEntry(node)) {
          return (
            <ShowcaseReorderableCell
              embedded
              key={node.id}
              label={showcaseNodeLabel(node)}
              menu={menuFor(node, { isShell: true })}
              nodeId={node.id}
              reorder={reorderEnabled ? reorder : null}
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
          return (
            <ShowcaseReorderableCell
              embedded
              key={node.id}
              label={node.name}
              menu={menuFor(node, { isGrouping: true })}
              nodeId={node.id}
              container
              drawer={reorderEnabled ? drawerFor(node) : null}
              reorder={reorderEnabled ? reorder : null}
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
          return (
            <ShowcaseReorderableCell
              embedded
              key={node.id}
              label={showcaseNodeLabel(node)}
              menu={menuFor(node)}
              nodeId={node.id}
              reorder={reorderEnabled ? reorder : null}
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

        return null;
      })}
      <ShowcaseAddCard onAdd={() => onAdd(parent)} />
    </ShowcaseGrid>
  );
}

export { ShowcaseItemsGrid };
