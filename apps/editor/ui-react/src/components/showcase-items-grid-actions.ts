import type DomainTypes from "../types/domain";
import type ShowcaseGridActionProperties from "../types/showcase";
import showcaseTreeModule from "../lib/showcase-tree";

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
  showcaseItemsGridActionsModule = {
    catalogStateFor,
    isCatalogEntry,
    isContainer,
    isNoteNode,
    nodeAction,
    nodeCatalogState,
    noteEditAction,
    optionalAction,
    ownedState,
    ownershipNoteFor,
    resolveNoteActions,
    resolveReorderActions,
    showcaseNodeLabel,
  };

export default showcaseItemsGridActionsModule;
