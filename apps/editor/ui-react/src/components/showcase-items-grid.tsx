import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import ShowcaseAddCard from "./showcase-add-card";
import ShowcaseCatalogCard from "./showcase-catalog-card";
import ShowcaseGrid from "./showcase-grid";
import type ShowcaseGridActionProperties from "../types/showcase";
import ShowcaseGroupingCard from "./showcase-grouping-card";
import ShowcaseItemMenu from "./showcase-item-menu";
import ShowcaseReorderableCell from "./showcase-reorderable-cell";
import ShowcaseSpringDrawer from "./showcase-spring-drawer";
import showcaseTreeModule from "../lib/showcase-tree";
import useShowcaseReorder from "../lib/showcase-reorder";

interface ShowcaseItemsGridProperties extends ShowcaseGridActionProperties {
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly onRenameGrouping: (node: DomainTypes.ShowcaseNode) => void;
}

interface ReorderActionsOptions {
  readonly isGroupingParent: boolean;
  readonly moveNode: (
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ) => void;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onMoveInto: ShowcaseGridActionProperties["onMoveInto"];
  readonly onMoveOut: ShowcaseGridActionProperties["onMoveOut"];
  readonly reorderEnabled: boolean;
}

interface NoteActionsOptions {
  readonly catalogState: ReturnType<typeof nodeCatalogState>;
  readonly isNote: boolean;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onDuplicate: ShowcaseGridActionProperties["onDuplicate"];
  readonly onEditNote: ShowcaseGridActionProperties["onEditNote"];
  readonly onOpenSiblings: ShowcaseGridActionProperties["onOpenSiblings"];
  readonly onOwnershipToggle: ShowcaseGridActionProperties["onOwnershipToggle"];
  readonly onReplaceNote: ShowcaseGridActionProperties["onReplaceNote"];
  readonly ownershipNote: DomainTypes.ShowcaseNode["note"];
}

const { isCatalogEntry, isNoteNode, nodeCatalogState, showcaseNodeLabel } =
    showcaseTreeModule,
  isContainer = function isContainer(node: DomainTypes.ShowcaseNode): boolean {
    return node.node_type === "grouping";
  },
  optionalAction = function optionalAction(
    isEnabled: boolean,
    action: () => void,
  ): (() => void) | undefined {
    if (!isEnabled) {
      return undefined;
    }
    return action;
  },
  nodeAction = function nodeAction(
    handler: ((node: DomainTypes.ShowcaseNode) => void) | undefined,
    node: DomainTypes.ShowcaseNode,
  ): (() => void) | undefined {
    if (!handler) {
      return undefined;
    }
    return () => {
      handler(node);
    };
  },
  noteEditAction = function noteEditAction(
    ownershipNote: DomainTypes.ShowcaseNode["note"],
    onEditNote: ShowcaseGridActionProperties["onEditNote"],
    nodeId: number,
  ): (() => void) | undefined {
    if (!ownershipNote || !onEditNote) {
      return undefined;
    }
    return () => {
      onEditNote(ownershipNote, nodeId);
    };
  },
  ownershipNoteFor = function ownershipNoteFor(
    node: DomainTypes.ShowcaseNode,
    isNote: boolean,
  ): DomainTypes.ShowcaseNode["note"] {
    if (!isNote) {
      return undefined;
    }
    return node.note;
  },
  catalogStateFor = function catalogStateFor(
    node: DomainTypes.ShowcaseNode,
    ownershipNote: DomainTypes.ShowcaseNode["note"],
  ): ReturnType<typeof nodeCatalogState> {
    if (ownershipNote === undefined) {
      return undefined;
    }
    return nodeCatalogState(node);
  },
  ownedState = function ownedState(
    catalogState: ReturnType<typeof nodeCatalogState>,
  ): boolean | undefined {
    if (catalogState === "owned") {
      return true;
    }
    if (catalogState === "seen") {
      return false;
    }
    return undefined;
  },
  resolveReorderActions = function resolveReorderActions({
    isGroupingParent,
    moveNode,
    node,
    onMoveInto,
    onMoveOut,
    reorderEnabled,
  }: ReorderActionsOptions): {
    onMoveDown: (() => void) | undefined;
    onMoveInto: (() => void) | undefined;
    onMoveOut: (() => void) | undefined;
    onMoveUp: (() => void) | undefined;
  } {
    return {
      onMoveDown: optionalAction(reorderEnabled, () => {
        moveNode(node, 1);
      }),
      onMoveInto: optionalAction(reorderEnabled && Boolean(onMoveInto), () =>
        onMoveInto?.(node),
      ),
      onMoveOut: optionalAction(
        reorderEnabled && isGroupingParent && Boolean(onMoveOut),
        () => onMoveOut?.(node),
      ),
      onMoveUp: optionalAction(reorderEnabled, () => {
        moveNode(node, -1);
      }),
    };
  },
  resolveNoteActions = function resolveNoteActions({
    catalogState,
    isNote,
    node,
    onDuplicate,
    onEditNote,
    onOpenSiblings,
    onOwnershipToggle,
    onReplaceNote,
    ownershipNote,
  }: NoteActionsOptions): {
    onDuplicate: (() => void) | undefined;
    onEditNote: (() => void) | undefined;
    onOpenSiblings: (() => void) | undefined;
    onReplaceNote: (() => void) | undefined;
    onToggleOwned: (() => void) | undefined;
    owned: boolean | undefined;
  } {
    return {
      onDuplicate: nodeAction(onDuplicate, node),
      onEditNote: noteEditAction(ownershipNote, onEditNote, node.id),
      onOpenSiblings: optionalAction(isNote && Boolean(onOpenSiblings), () =>
        onOpenSiblings?.(node),
      ),
      onReplaceNote: nodeAction(onReplaceNote, node),
      onToggleOwned: optionalAction(Boolean(catalogState), () =>
        onOwnershipToggle?.(ownershipNote, catalogState !== "owned", node.id),
      ),
      owned: ownedState(catalogState),
    };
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
  }: ShowcaseItemsGridProperties): JSX.Element {
    const reorder = useShowcaseReorder({
        nodes: items,
        onDragState,
        onMove: (sourceId, parentId, position) => {
          void onMove(sourceId, parentId, position);
        },
        onReorder: (orderedIds) => {
          onReorder(parent?.id ?? undefined, orderedIds);
        },
      }),
      isGroupingParent = parent?.node_type === "grouping",
      drawerFor = function drawerFor(
        node: DomainTypes.ShowcaseNode,
      ): JSX.Element | undefined {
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
      moveNode = function moveNode(
        node: DomainTypes.ShowcaseNode,
        direction: number,
      ): void {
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
        node: DomainTypes.ShowcaseNode,
        {
          isGrouping = false,
          isShell = false,
        }: { readonly isGrouping?: boolean; readonly isShell?: boolean } = {},
      ): JSX.Element {
        const index = items.findIndex((entry) => entry.id === node.id),
          label = showcaseNodeLabel(node),
          isNote = isNoteNode(node),
          ownershipNote = ownershipNoteFor(node, isNote),
          catalogState = catalogStateFor(node, ownershipNote),
          reorderActions = resolveReorderActions({
            isGroupingParent,
            moveNode,
            node,
            onMoveInto,
            onMoveOut,
            reorderEnabled,
          }),
          noteActions = resolveNoteActions({
            catalogState,
            isNote,
            node,
            onDuplicate,
            onEditNote,
            onOpenSiblings,
            onOwnershipToggle,
            onReplaceNote,
            ownershipNote,
          });
        return (
          <ShowcaseItemMenu
            canClearCover={isGrouping && node.cover_note_id !== undefined}
            canDuplicate={canDuplicate}
            canMoveDown={index !== -1 && index < items.length - 1}
            canMoveUp={index > 0}
            canSetCover={isGroupingParent}
            isGrouping={isGrouping}
            isNote={isNote}
            isShell={isShell}
            label={label || "item"}
            onAddCatalogShell={() => {
              onAddShellAfter(parent, node);
            }}
            onAddGrouping={() => {
              onAddGroupingAfter(parent, node);
            }}
            onAddNote={() => {
              onAddNoteAfter(parent, node);
            }}
            onClearCover={() => {
              onClearCover(node);
            }}
            onDuplicate={noteActions.onDuplicate}
            onEditDetails={() => {
              onEditShell(node);
            }}
            onEditNote={noteActions.onEditNote}
            onMoveDown={reorderActions.onMoveDown}
            onMoveInto={reorderActions.onMoveInto}
            onMoveOut={reorderActions.onMoveOut}
            onMoveUp={reorderActions.onMoveUp}
            onOpen={() => {
              onOpenGrouping(node);
            }}
            onOpenSiblings={noteActions.onOpenSiblings}
            onRemove={() => {
              onRemove(node);
            }}
            onRename={() => {
              onRenameGrouping(node);
            }}
            onReplaceNote={noteActions.onReplaceNote}
            onReplaceShell={() => {
              onOpenShell(node);
            }}
            onSetCover={() => {
              onSetCover(node);
            }}
            onToggleOwned={noteActions.onToggleOwned}
            owned={noteActions.owned}
            showCoverActions={!isGrouping && isGroupingParent}
            siblingCount={node.sibling_count ?? 0}
          />
        );
      },
      renderCatalogEntry = function renderCatalogEntry(
        node: DomainTypes.ShowcaseNode,
      ): JSX.Element {
        let resolvedReorder: typeof reorder | undefined = reorder;
        if (!reorderEnabled) {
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
            {({ grip, menu }) => {
              const returnValue = (
                <ShowcaseCatalogCard
                  grip={grip}
                  layout={catalogLayout}
                  menu={menu}
                  node={node}
                  onOpenFinder={onOpenShell}
                  onPresent={onPresent}
                  onToggleOwned={onOwnershipToggle}
                />
              );
              return returnValue;
            }}
          </ShowcaseReorderableCell>
        );
      },
      renderGroupingItem = function renderGroupingItem(
        node: DomainTypes.ShowcaseNode,
      ): JSX.Element {
        let resolvedDrawer: JSX.Element | undefined = drawerFor(node),
          resolvedReorder: typeof reorder | undefined = reorder;
        if (!reorderEnabled) {
          resolvedDrawer = undefined;
          resolvedReorder = undefined;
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
            reorder={resolvedReorder}
            springing={reorderEnabled && reorder.springId === node.id}
            targetChildren={node.children}
          >
            {({ grip, menu }) => {
              const returnValue = (
                <ShowcaseGroupingCard
                  grip={grip}
                  layout={catalogLayout}
                  menu={menu}
                  node={node}
                  onOpen={() => {
                    onOpenGrouping(node);
                  }}
                  springing={reorderEnabled && reorder.springId === node.id}
                />
              );
              return returnValue;
            }}
          </ShowcaseReorderableCell>
        );
      },
      renderNoteItem = function renderNoteItem(
        node: DomainTypes.ShowcaseNode,
      ): JSX.Element {
        let resolvedReorder: typeof reorder | undefined = reorder;
        if (!reorderEnabled) {
          resolvedReorder = undefined;
        }
        return (
          <ShowcaseReorderableCell
            embedded
            key={node.id}
            label={showcaseNodeLabel(node)}
            menu={menuFor(node)}
            nodeId={node.id}
            reorder={resolvedReorder}
          >
            {({ grip, menu }) => {
              const returnValue = (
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
              );
              return returnValue;
            }}
          </ShowcaseReorderableCell>
        );
      },
      renderItem = function renderItem(
        node: DomainTypes.ShowcaseNode,
      ): JSX.Element | undefined {
        if (isCatalogEntry(node)) {
          return renderCatalogEntry(node);
        }
        if (node.node_type === "grouping") {
          return renderGroupingItem(node);
        }
        if (node.node_type === "note") {
          return renderNoteItem(node);
        }
        return undefined;
      };

    return (
      <ShowcaseGrid catalogLayout={catalogLayout} size={photoSize}>
        {items.map((item) => renderItem(item))}
        <ShowcaseAddCard
          onAdd={() => {
            onAdd(parent);
          }}
        />
      </ShowcaseGrid>
    );
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ShowcaseItemsGridProperties as ShowcaseItemsGridProps };

export default ShowcaseItemsGrid;
