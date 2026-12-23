import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type ShowcaseGridActionProperties from "../types/showcase";
import ShowcaseItemMenu from "./showcase-item-menu";
import showcaseItemsGridActionsModule from "./showcase-items-grid-actions";

interface ShowcaseGridItemMenuProperties {
  readonly canDuplicate: boolean;
  readonly isGrouping: boolean;
  readonly isGroupingParent: boolean;
  readonly isShell: boolean;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly moveNode: (
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ) => void;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onAddGroupingAfter: ShowcaseGridActionProperties["onAddGroupingAfter"];
  readonly onAddNoteAfter: ShowcaseGridActionProperties["onAddNoteAfter"];
  readonly onAddShellAfter: ShowcaseGridActionProperties["onAddShellAfter"];
  readonly onClearCover: ShowcaseGridActionProperties["onClearCover"];
  readonly onDuplicate: ShowcaseGridActionProperties["onDuplicate"];
  readonly onEditNote: ShowcaseGridActionProperties["onEditNote"];
  readonly onEditShell: ShowcaseGridActionProperties["onEditShell"];
  readonly onMoveInto: ShowcaseGridActionProperties["onMoveInto"];
  readonly onMoveOut: ShowcaseGridActionProperties["onMoveOut"];
  readonly onOpenGrouping: ShowcaseGridActionProperties["onOpenGrouping"];
  readonly onOpenShell: ShowcaseGridActionProperties["onOpenShell"];
  readonly onOpenSiblings: ShowcaseGridActionProperties["onOpenSiblings"];
  readonly onOwnershipToggle: ShowcaseGridActionProperties["onOwnershipToggle"];
  readonly onRemove: ShowcaseGridActionProperties["onRemove"];
  readonly onRenameGrouping: (node: DomainTypes.ShowcaseNode) => void;
  readonly onReplaceNote: ShowcaseGridActionProperties["onReplaceNote"];
  readonly onSetCover: ShowcaseGridActionProperties["onSetCover"];
  readonly parent: DomainTypes.ShowcaseNode | undefined;
  readonly reorderEnabled: boolean;
}

const {
    catalogStateFor,
    isNoteNode,
    ownershipNoteFor,
    resolveNoteActions,
    resolveReorderActions,
    showcaseNodeLabel,
  } = showcaseItemsGridActionsModule,
  ShowcaseGridItemMenu = function ShowcaseGridItemMenu({
    canDuplicate,
    isGrouping,
    isGroupingParent,
    isShell,
    items,
    moveNode,
    node,
    onAddGroupingAfter,
    onAddNoteAfter,
    onAddShellAfter,
    onClearCover,
    onDuplicate,
    onEditNote,
    onEditShell,
    onMoveInto,
    onMoveOut,
    onOpenGrouping,
    onOpenShell,
    onOpenSiblings,
    onOwnershipToggle,
    onRemove,
    onRenameGrouping,
    onReplaceNote,
    onSetCover,
    parent,
    reorderEnabled,
  }: ShowcaseGridItemMenuProperties): JSX.Element {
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
  };

export default ShowcaseGridItemMenu;
