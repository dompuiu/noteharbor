import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import ShowcaseAddCard from "./showcase-add-card";
import ShowcaseCatalogCard from "./showcase-catalog-card";
import ShowcaseGrid from "./showcase-grid";
import type ShowcaseGridActionProperties from "../types/showcase";
import ShowcaseGridItemMenu from "./showcase-grid-item-menu";
import ShowcaseGroupingCard from "./showcase-grouping-card";
import ShowcaseReorderableCell from "./showcase-reorderable-cell";
import ShowcaseSpringDrawer from "./showcase-spring-drawer";
import showcaseItemsGridActionsModule from "./showcase-items-grid-actions";
import useShowcaseReorder from "../lib/showcase-reorder";

interface ShowcaseItemsGridProperties extends ShowcaseGridActionProperties {
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly onRenameGrouping: (node: DomainTypes.ShowcaseNode) => void;
}

const { isCatalogEntry, isContainer, showcaseNodeLabel } =
    showcaseItemsGridActionsModule,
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
        return (
          <ShowcaseGridItemMenu
            canDuplicate={canDuplicate}
            isGrouping={isGrouping}
            isGroupingParent={isGroupingParent}
            isShell={isShell}
            items={items}
            moveNode={moveNode}
            node={node}
            onAddGroupingAfter={onAddGroupingAfter}
            onAddNoteAfter={onAddNoteAfter}
            onAddShellAfter={onAddShellAfter}
            onClearCover={onClearCover}
            onDuplicate={onDuplicate}
            onEditNote={onEditNote}
            onEditShell={onEditShell}
            onMoveInto={onMoveInto}
            onMoveOut={onMoveOut}
            onOpenGrouping={onOpenGrouping}
            onOpenShell={onOpenShell}
            onOpenSiblings={onOpenSiblings}
            onOwnershipToggle={onOwnershipToggle}
            onRemove={onRemove}
            onRenameGrouping={onRenameGrouping}
            onReplaceNote={onReplaceNote}
            onSetCover={onSetCover}
            parent={parent}
            reorderEnabled={reorderEnabled}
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
