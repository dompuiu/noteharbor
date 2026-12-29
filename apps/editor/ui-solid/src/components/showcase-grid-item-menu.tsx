/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Grid item menu translates a node's reorder and note capabilities into the shared item menu props. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { type ComponentProps, createMemo } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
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
  /* jscpd:ignore-end */
  resolveGridItemMenuStateSolid = function resolveGridItemMenuStateSolid(
    propertiesSolid: ShowcaseGridItemMenuProperties,
  ): GridItemMenuState {
    const indexSolid = propertiesSolid.items.findIndex(
        (entrySolid) => entrySolid.id === propertiesSolid.node.id,
      ),
      isNoteSolid = isNoteNode(propertiesSolid.node),
      ownershipNoteSolid = ownershipNoteFor(propertiesSolid.node, isNoteSolid);
    return {
      catalogState: catalogStateFor(propertiesSolid.node, ownershipNoteSolid),
      index: indexSolid,
      isNote: isNoteSolid,
      label: showcaseNodeLabel(propertiesSolid.node),
      ownershipNote: ownershipNoteSolid,
    };
  },
  buildReorderActionsSolid = function buildReorderActionsSolid(
    propertiesSolid: ShowcaseGridItemMenuProperties,
  ): ReorderActionProperties {
    return resolveReorderActions({
      isGroupingParent: propertiesSolid.isGroupingParent,
      moveNode: propertiesSolid.moveNode,
      node: propertiesSolid.node,
      onMoveInto: propertiesSolid.onMoveInto,
      onMoveOut: propertiesSolid.onMoveOut,
      reorderEnabled: propertiesSolid.reorderEnabled,
    });
  },
  buildNoteActionsSolid = function buildNoteActionsSolid(
    propertiesSolid: ShowcaseGridItemMenuProperties,
    stateSolid: GridItemMenuState,
  ): NoteActionProperties {
    return resolveNoteActions({
      catalogState: stateSolid.catalogState,
      isNote: stateSolid.isNote,
      node: propertiesSolid.node,
      onDuplicate: propertiesSolid.onDuplicate,
      onEditNote: propertiesSolid.onEditNote,
      onOpenSiblings: propertiesSolid.onOpenSiblings,
      onOwnershipToggle: propertiesSolid.onOwnershipToggle,
      onReplaceNote: propertiesSolid.onReplaceNote,
      ownershipNote: stateSolid.ownershipNote,
    });
  },
  resolveGridItemMenuModelSolid = function resolveGridItemMenuModelSolid(
    propertiesSolid: ShowcaseGridItemMenuProperties,
  ): GridItemMenuModel {
    const stateSolid = resolveGridItemMenuStateSolid(propertiesSolid);
    return {
      noteActions: buildNoteActionsSolid(propertiesSolid, stateSolid),
      reorderActions: buildReorderActionsSolid(propertiesSolid),
      state: stateSolid,
    };
  },
  addActionSolid = function addActionSolid(
    handlerSolid: (
      parentSolid: DomainTypes.ShowcaseNode | undefined,
      nodeSolid: DomainTypes.ShowcaseNode,
    ) => void,
    parentSolid: DomainTypes.ShowcaseNode | undefined,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): () => void {
    return function handleParentNodeActionSolid(): void {
      handlerSolid(parentSolid, nodeSolid);
    };
  },
  createNodeHandlerSolid = function createNodeHandlerSolid(
    handlerSolid: ((nodeSolid: DomainTypes.ShowcaseNode) => void) | undefined,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): () => void {
    return function handleNodeActionSolid(): void {
      handlerSolid?.(nodeSolid);
    };
  },
  buildMenuStateFlagPropertiesSolid =
    function buildMenuStateFlagPropertiesSolid(
      propertiesSolid: ShowcaseGridItemMenuProperties,
      modelSolid: GridItemMenuModel,
    ): MenuStateFlagProperties {
      return {
        canClearCover:
          propertiesSolid.isGrouping &&
          propertiesSolid.node.cover_note_id !== undefined,
        canDuplicate: propertiesSolid.canDuplicate,
        canMoveDown:
          modelSolid.state.index !== -1 &&
          modelSolid.state.index < propertiesSolid.items.length - 1,
        canMoveUp: modelSolid.state.index > 0,
        canSetCover: propertiesSolid.isGroupingParent,
      };
    },
  buildMenuDisplayFlagPropertiesSolid =
    function buildMenuDisplayFlagPropertiesSolid(
      propertiesSolid: ShowcaseGridItemMenuProperties,
      modelSolid: GridItemMenuModel,
    ): MenuDisplayFlagProperties {
      return {
        isGrouping: propertiesSolid.isGrouping,
        isNote: modelSolid.state.isNote,
        isShell: propertiesSolid.isShell,
        label: modelSolid.state.label || "item",
        owned: modelSolid.noteActions.owned,
        showCoverActions:
          !propertiesSolid.isGrouping && propertiesSolid.isGroupingParent,
        siblingCount: propertiesSolid.node.sibling_count ?? 0,
      };
    },
  buildMenuDirectActionPropertiesSolid =
    function buildMenuDirectActionPropertiesSolid(
      modelSolid: GridItemMenuModel,
    ): MenuDirectActionProperties {
      return {
        onDuplicate: modelSolid.noteActions.onDuplicate,
        onEditNote: modelSolid.noteActions.onEditNote,
        onMoveDown: modelSolid.reorderActions.onMoveDown,
        onMoveInto: modelSolid.reorderActions.onMoveInto,
        onMoveOut: modelSolid.reorderActions.onMoveOut,
        onMoveUp: modelSolid.reorderActions.onMoveUp,
        onOpenSiblings: modelSolid.noteActions.onOpenSiblings,
        onReplaceNote: modelSolid.noteActions.onReplaceNote,
        onToggleOwned: modelSolid.noteActions.onToggleOwned,
      };
    },
  buildMenuAddCallbackPropertiesSolid =
    function buildMenuAddCallbackPropertiesSolid(
      propertiesSolid: ShowcaseGridItemMenuProperties,
    ): MenuAddCallbackProperties {
      const { node: nodeSolid, parent: parentSolid } = propertiesSolid;
      return {
        onAddCatalogShell: addActionSolid(
          propertiesSolid.onAddShellAfter,
          parentSolid,
          nodeSolid,
        ),
        onAddGrouping: addActionSolid(
          propertiesSolid.onAddGroupingAfter,
          parentSolid,
          nodeSolid,
        ),
        onAddNote: addActionSolid(
          propertiesSolid.onAddNoteAfter,
          parentSolid,
          nodeSolid,
        ),
      };
    },
  buildMenuNodeCallbackPropertiesSolid =
    function buildMenuNodeCallbackPropertiesSolid(
      propertiesSolid: ShowcaseGridItemMenuProperties,
    ): MenuNodeCallbackProperties {
      const { node: nodeSolid } = propertiesSolid;
      return {
        onClearCover: createNodeHandlerSolid(
          propertiesSolid.onClearCover,
          nodeSolid,
        ),
        onEditDetails: createNodeHandlerSolid(
          propertiesSolid.onEditShell,
          nodeSolid,
        ),
        onOpen: createNodeHandlerSolid(
          propertiesSolid.onOpenGrouping,
          nodeSolid,
        ),
        onRemove: createNodeHandlerSolid(propertiesSolid.onRemove, nodeSolid),
        onRename: createNodeHandlerSolid(
          propertiesSolid.onRenameGrouping,
          nodeSolid,
        ),
        onReplaceShell: createNodeHandlerSolid(
          propertiesSolid.onOpenShell,
          nodeSolid,
        ),
        onSetCover: createNodeHandlerSolid(
          propertiesSolid.onSetCover,
          nodeSolid,
        ),
      };
    },
  buildMenuCallbackPropertiesSolid = function buildMenuCallbackPropertiesSolid(
    propertiesSolid: ShowcaseGridItemMenuProperties,
  ): MenuAddCallbackProperties & MenuNodeCallbackProperties {
    const addPropertiesSolid =
        buildMenuAddCallbackPropertiesSolid(propertiesSolid),
      nodePropertiesSolid =
        buildMenuNodeCallbackPropertiesSolid(propertiesSolid);
    return { ...addPropertiesSolid, ...nodePropertiesSolid };
  },
  buildShowcaseItemMenuPropertiesSolid =
    function buildShowcaseItemMenuPropertiesSolid(
      propertiesSolid: ShowcaseGridItemMenuProperties,
      modelSolid: GridItemMenuModel,
    ): ItemMenuProperties {
      const stateFlagPropertiesSolid = buildMenuStateFlagPropertiesSolid(
          propertiesSolid,
          modelSolid,
        ),
        displayFlagPropertiesSolid = buildMenuDisplayFlagPropertiesSolid(
          propertiesSolid,
          modelSolid,
        ),
        directActionPropertiesSolid =
          buildMenuDirectActionPropertiesSolid(modelSolid),
        callbackPropertiesSolid =
          buildMenuCallbackPropertiesSolid(propertiesSolid);
      return {
        ...stateFlagPropertiesSolid,
        ...displayFlagPropertiesSolid,
        ...directActionPropertiesSolid,
        ...callbackPropertiesSolid,
      };
    },
  ShowcaseGridItemMenu = function ShowcaseGridItemMenu(
    properties: ShowcaseGridItemMenuProperties,
  ): JSX.Element {
    const model = createMemo(() => resolveGridItemMenuModelSolid(properties)),
      menu = createMemo(() =>
        buildShowcaseItemMenuPropertiesSolid(properties, model()),
      );
    return (
      <ShowcaseItemMenu
        canClearCover={menu().canClearCover}
        canDuplicate={menu().canDuplicate}
        canMoveDown={menu().canMoveDown}
        canMoveUp={menu().canMoveUp}
        canSetCover={menu().canSetCover}
        isGrouping={menu().isGrouping}
        isNote={menu().isNote}
        isShell={menu().isShell}
        label={menu().label}
        onAddCatalogShell={menu().onAddCatalogShell}
        onAddGrouping={menu().onAddGrouping}
        onAddNote={menu().onAddNote}
        onClearCover={menu().onClearCover}
        onDuplicate={menu().onDuplicate}
        onEditDetails={menu().onEditDetails}
        onEditNote={menu().onEditNote}
        onMoveDown={menu().onMoveDown}
        onMoveInto={menu().onMoveInto}
        onMoveOut={menu().onMoveOut}
        onMoveUp={menu().onMoveUp}
        onOpen={menu().onOpen}
        onOpenSiblings={menu().onOpenSiblings}
        onRemove={menu().onRemove}
        onRename={menu().onRename}
        onReplaceNote={menu().onReplaceNote}
        onReplaceShell={menu().onReplaceShell}
        onSetCover={menu().onSetCover}
        onToggleOwned={menu().onToggleOwned}
        owned={menu().owned}
        showCoverActions={menu().showCoverActions}
        siblingCount={menu().siblingCount}
      />
    );
  };

export default ShowcaseGridItemMenu;
