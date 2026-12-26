"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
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

interface GridItemMenuState {
  readonly catalogState: ReturnType<typeof catalogStateFor>;
  readonly index: number;
  readonly isNote: boolean;
  readonly label: string;
  readonly ownershipNote: DomainTypes.ShowcaseNode["note"];
}

type ItemMenuProperties = ComponentProps<typeof ShowcaseItemMenu>;
type ReorderActionProperties = ReturnType<typeof resolveReorderActions>;
type NoteActionProperties = ReturnType<typeof resolveNoteActions>;

interface GridItemMenuModel {
  readonly noteActions: NoteActionProperties;
  readonly reorderActions: ReorderActionProperties;
  readonly state: GridItemMenuState;
}

type MenuStateFlagProperties = Pick<
  ItemMenuProperties,
  "canClearCover" | "canDuplicate" | "canMoveDown" | "canMoveUp" | "canSetCover"
>;
type MenuDisplayFlagProperties = Pick<
  ItemMenuProperties,
  | "isGrouping"
  | "isNote"
  | "isShell"
  | "label"
  | "owned"
  | "showCoverActions"
  | "siblingCount"
>;
type MenuDirectActionProperties = Pick<
  ItemMenuProperties,
  | "onDuplicate"
  | "onEditNote"
  | "onMoveDown"
  | "onMoveInto"
  | "onMoveOut"
  | "onMoveUp"
  | "onOpenSiblings"
  | "onReplaceNote"
  | "onToggleOwned"
>;
type MenuAddCallbackProperties = Pick<
  ItemMenuProperties,
  "onAddCatalogShell" | "onAddGrouping" | "onAddNote"
>;
type MenuNodeCallbackProperties = Pick<
  ItemMenuProperties,
  | "onClearCover"
  | "onEditDetails"
  | "onOpen"
  | "onRemove"
  | "onRename"
  | "onReplaceShell"
  | "onSetCover"
>;

const {
    catalogStateFor,
    isNoteNode,
    ownershipNoteFor,
    resolveNoteActions,
    resolveReorderActions,
    showcaseNodeLabel,
  } = showcaseItemsGridActionsModule,
  resolveGridItemMenuState = function resolveGridItemMenuState(
    properties: ShowcaseGridItemMenuProperties,
  ): GridItemMenuState {
    const index = properties.items.findIndex(
        (entry) => entry.id === properties.node.id,
      ),
      isNote = isNoteNode(properties.node),
      ownershipNote = ownershipNoteFor(properties.node, isNote);
    return {
      catalogState: catalogStateFor(properties.node, ownershipNote),
      index,
      isNote,
      label: showcaseNodeLabel(properties.node),
      ownershipNote,
    };
  },
  buildReorderActions = function buildReorderActions(
    properties: ShowcaseGridItemMenuProperties,
  ): ReorderActionProperties {
    return resolveReorderActions({
      isGroupingParent: properties.isGroupingParent,
      moveNode: properties.moveNode,
      node: properties.node,
      onMoveInto: properties.onMoveInto,
      onMoveOut: properties.onMoveOut,
      reorderEnabled: properties.reorderEnabled,
    });
  },
  buildNoteActions = function buildNoteActions(
    properties: ShowcaseGridItemMenuProperties,
    state: GridItemMenuState,
  ): NoteActionProperties {
    return resolveNoteActions({
      catalogState: state.catalogState,
      isNote: state.isNote,
      node: properties.node,
      onDuplicate: properties.onDuplicate,
      onEditNote: properties.onEditNote,
      onOpenSiblings: properties.onOpenSiblings,
      onOwnershipToggle: properties.onOwnershipToggle,
      onReplaceNote: properties.onReplaceNote,
      ownershipNote: state.ownershipNote,
    });
  },
  resolveGridItemMenuModel = function resolveGridItemMenuModel(
    properties: ShowcaseGridItemMenuProperties,
  ): GridItemMenuModel {
    const state = resolveGridItemMenuState(properties);
    return {
      noteActions: buildNoteActions(properties, state),
      reorderActions: buildReorderActions(properties),
      state,
    };
  },
  addAction = function addAction(
    handler: (
      parent: DomainTypes.ShowcaseNode | undefined,
      node: DomainTypes.ShowcaseNode,
    ) => void,
    parent: DomainTypes.ShowcaseNode | undefined,
    node: DomainTypes.ShowcaseNode,
  ): () => void {
    return function handleParentNodeAction(): void {
      handler(parent, node);
    };
  },
  createNodeHandler = function createNodeHandler(
    handler: ((node: DomainTypes.ShowcaseNode) => void) | undefined,
    node: DomainTypes.ShowcaseNode,
  ): () => void {
    return function handleNodeAction(): void {
      handler?.(node);
    };
  },
  buildMenuStateFlagProperties = function buildMenuStateFlagProperties(
    properties: ShowcaseGridItemMenuProperties,
    model: GridItemMenuModel,
  ): MenuStateFlagProperties {
    return {
      canClearCover:
        properties.isGrouping && properties.node.cover_note_id !== undefined,
      canDuplicate: properties.canDuplicate,
      canMoveDown:
        model.state.index !== -1 &&
        model.state.index < properties.items.length - 1,
      canMoveUp: model.state.index > 0,
      canSetCover: properties.isGroupingParent,
    };
  },
  buildMenuDisplayFlagProperties = function buildMenuDisplayFlagProperties(
    properties: ShowcaseGridItemMenuProperties,
    model: GridItemMenuModel,
  ): MenuDisplayFlagProperties {
    return {
      isGrouping: properties.isGrouping,
      isNote: model.state.isNote,
      isShell: properties.isShell,
      label: model.state.label || "item",
      owned: model.noteActions.owned,
      showCoverActions: !properties.isGrouping && properties.isGroupingParent,
      siblingCount: properties.node.sibling_count ?? 0,
    };
  },
  buildMenuDirectActionProperties = function buildMenuDirectActionProperties(
    model: GridItemMenuModel,
  ): MenuDirectActionProperties {
    return {
      onDuplicate: model.noteActions.onDuplicate,
      onEditNote: model.noteActions.onEditNote,
      onMoveDown: model.reorderActions.onMoveDown,
      onMoveInto: model.reorderActions.onMoveInto,
      onMoveOut: model.reorderActions.onMoveOut,
      onMoveUp: model.reorderActions.onMoveUp,
      onOpenSiblings: model.noteActions.onOpenSiblings,
      onReplaceNote: model.noteActions.onReplaceNote,
      onToggleOwned: model.noteActions.onToggleOwned,
    };
  },
  buildMenuAddCallbackProperties = function buildMenuAddCallbackProperties(
    properties: ShowcaseGridItemMenuProperties,
  ): MenuAddCallbackProperties {
    const { node, parent } = properties;
    return {
      onAddCatalogShell: addAction(properties.onAddShellAfter, parent, node),
      onAddGrouping: addAction(properties.onAddGroupingAfter, parent, node),
      onAddNote: addAction(properties.onAddNoteAfter, parent, node),
    };
  },
  buildMenuNodeCallbackProperties = function buildMenuNodeCallbackProperties(
    properties: ShowcaseGridItemMenuProperties,
  ): MenuNodeCallbackProperties {
    const { node } = properties;
    return {
      onClearCover: createNodeHandler(properties.onClearCover, node),
      onEditDetails: createNodeHandler(properties.onEditShell, node),
      onOpen: createNodeHandler(properties.onOpenGrouping, node),
      onRemove: createNodeHandler(properties.onRemove, node),
      onRename: createNodeHandler(properties.onRenameGrouping, node),
      onReplaceShell: createNodeHandler(properties.onOpenShell, node),
      onSetCover: createNodeHandler(properties.onSetCover, node),
    };
  },
  buildMenuCallbackProperties = function buildMenuCallbackProperties(
    properties: ShowcaseGridItemMenuProperties,
  ): MenuAddCallbackProperties & MenuNodeCallbackProperties {
    const addProperties = buildMenuAddCallbackProperties(properties),
      nodeProperties = buildMenuNodeCallbackProperties(properties);
    return { ...addProperties, ...nodeProperties };
  },
  buildShowcaseItemMenuProperties = function buildShowcaseItemMenuProperties(
    properties: ShowcaseGridItemMenuProperties,
    model: GridItemMenuModel,
  ): ItemMenuProperties {
    const stateFlagProperties = buildMenuStateFlagProperties(properties, model),
      displayFlagProperties = buildMenuDisplayFlagProperties(properties, model),
      directActionProperties = buildMenuDirectActionProperties(model),
      callbackProperties = buildMenuCallbackProperties(properties);
    return {
      ...stateFlagProperties,
      ...displayFlagProperties,
      ...directActionProperties,
      ...callbackProperties,
    };
  },
  ShowcaseGridItemMenu = function ShowcaseGridItemMenu(
    properties: ShowcaseGridItemMenuProperties,
  ): JSX.Element {
    const model = resolveGridItemMenuModel(properties);
    return (
      <ShowcaseItemMenu
        {...buildShowcaseItemMenuProperties(properties, model)}
      />
    );
  };

export default ShowcaseGridItemMenu;
