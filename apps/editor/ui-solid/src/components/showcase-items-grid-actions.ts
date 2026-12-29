/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-items-grid-actions module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type DomainTypes from "../types/domain";
import type ShowcaseGridActionProperties from "../types/showcase";
import showcaseTreeModule from "../lib/showcase-tree";

interface ReorderActionsOptions {
  readonly isGroupingParent: boolean;
  readonly moveNode: (
    nodeSolid: DomainTypes.ShowcaseNode,
    directionSolid: number,
  ) => void;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onMoveInto: ShowcaseGridActionProperties["onMoveInto"];
  readonly onMoveOut: ShowcaseGridActionProperties["onMoveOut"];
  readonly reorderEnabled: boolean;
}

interface NoteActionsOptions {
  /* jscpd:ignore-start */
  readonly catalogState: ReturnType<typeof nodeCatalogStateSolid>;
  readonly isNote: boolean;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onDuplicate: ShowcaseGridActionProperties["onDuplicate"];
  readonly onEditNote: ShowcaseGridActionProperties["onEditNote"];
  readonly onOpenSiblings: ShowcaseGridActionProperties["onOpenSiblings"];
  readonly onOwnershipToggle: ShowcaseGridActionProperties["onOwnershipToggle"];
  readonly onReplaceNote: ShowcaseGridActionProperties["onReplaceNote"];
  readonly ownershipNote: DomainTypes.ShowcaseNode["note"];
}

interface ReorderActionHandlers {
  readonly onMoveDown: (() => void) | undefined;
  readonly onMoveInto: (() => void) | undefined;
  readonly onMoveOut: (() => void) | undefined;
  readonly onMoveUp: (() => void) | undefined;
}

interface NoteActionHandlers {
  readonly onDuplicate: (() => void) | undefined;
  readonly onEditNote: (() => void) | undefined;
  readonly onOpenSiblings: (() => void) | undefined;
  readonly onReplaceNote: (() => void) | undefined;
  readonly onToggleOwned: (() => void) | undefined;
  readonly owned: boolean | undefined;
}

const {
    isCatalogEntry: isCatalogEntrySolid,
    /* jscpd:ignore-end */
    isNoteNode: isNoteNodeSolid,
    nodeCatalogState: nodeCatalogStateSolid,
    showcaseNodeLabel: showcaseNodeLabelSolid,
  } = showcaseTreeModule,
  isContainerSolid = function isContainerSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
  ): boolean {
    return nodeSolid.node_type === "grouping";
  },
  optionalActionSolid = function optionalActionSolid(
    isEnabledSolid: boolean,
    actionSolid: () => void,
  ): (() => void) | undefined {
    if (!isEnabledSolid) {
      return undefined;
    }
    return actionSolid;
  },
  nodeActionSolid = function nodeActionSolid(
    handlerSolid: ((nodeSolid: DomainTypes.ShowcaseNode) => void) | undefined,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): (() => void) | undefined {
    if (!handlerSolid) {
      return undefined;
    }
    return () => {
      handlerSolid(nodeSolid);
    };
  },
  noteEditActionSolid = function noteEditActionSolid(
    ownershipNoteSolid: DomainTypes.ShowcaseNode["note"],
    onEditNoteSolid: ShowcaseGridActionProperties["onEditNote"],
    nodeIdSolid: number,
  ): (() => void) | undefined {
    if (!ownershipNoteSolid || !onEditNoteSolid) {
      return undefined;
    }
    return () => {
      onEditNoteSolid(ownershipNoteSolid, nodeIdSolid);
    };
  },
  ownershipNoteForSolid = function ownershipNoteForSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
    isNoteSolid: boolean,
  ): DomainTypes.ShowcaseNode["note"] {
    if (!isNoteSolid) {
      return undefined;
    }
    return nodeSolid.note;
  },
  catalogStateForSolid = function catalogStateForSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
    ownershipNoteSolid: DomainTypes.ShowcaseNode["note"],
  ): ReturnType<typeof nodeCatalogStateSolid> {
    if (ownershipNoteSolid === undefined) {
      return undefined;
    }
    return nodeCatalogStateSolid(nodeSolid);
  },
  ownedStateSolid = function ownedStateSolid(
    catalogStateSolid: ReturnType<typeof nodeCatalogStateSolid>,
  ): boolean | undefined {
    if (catalogStateSolid === "owned") {
      return true;
    }
    if (catalogStateSolid === "seen") {
      return false;
    }
    return undefined;
  },
  createReorderMoveActionSolid = function createReorderMoveActionSolid(
    optionsSolid: ReorderActionsOptions,
    directionSolid: number,
  ): (() => void) | undefined {
    return optionalActionSolid(optionsSolid.reorderEnabled, () => {
      optionsSolid.moveNode(optionsSolid.node, directionSolid);
    });
  },
  createReorderMoveIntoActionSolid = function createReorderMoveIntoActionSolid(
    optionsSolid: ReorderActionsOptions,
  ): (() => void) | undefined {
    return optionalActionSolid(
      optionsSolid.reorderEnabled && Boolean(optionsSolid.onMoveInto),
      () => {
        optionsSolid.onMoveInto?.(optionsSolid.node);
      },
    );
  },
  createReorderMoveOutActionSolid = function createReorderMoveOutActionSolid(
    optionsSolid: ReorderActionsOptions,
  ): (() => void) | undefined {
    return optionalActionSolid(
      optionsSolid.reorderEnabled &&
        optionsSolid.isGroupingParent &&
        Boolean(optionsSolid.onMoveOut),
      () => {
        optionsSolid.onMoveOut?.(optionsSolid.node);
      },
    );
  },
  resolveReorderActionsSolid = function resolveReorderActionsSolid(
    optionsSolid: ReorderActionsOptions,
  ): ReorderActionHandlers {
    return {
      onMoveDown: createReorderMoveActionSolid(optionsSolid, 1),
      onMoveInto: createReorderMoveIntoActionSolid(optionsSolid),
      onMoveOut: createReorderMoveOutActionSolid(optionsSolid),
      onMoveUp: createReorderMoveActionSolid(optionsSolid, -1),
    };
  },
  createNoteSiblingsActionSolid = function createNoteSiblingsActionSolid(
    optionsSolid: NoteActionsOptions,
  ): (() => void) | undefined {
    return optionalActionSolid(
      optionsSolid.isNote && Boolean(optionsSolid.onOpenSiblings),
      () => {
        optionsSolid.onOpenSiblings?.(optionsSolid.node);
      },
    );
  },
  createOwnershipToggleActionSolid = function createOwnershipToggleActionSolid(
    optionsSolid: NoteActionsOptions,
  ): (() => void) | undefined {
    return optionalActionSolid(Boolean(optionsSolid.catalogState), () => {
      optionsSolid.onOwnershipToggle?.(
        optionsSolid.ownershipNote,
        optionsSolid.catalogState !== "owned",
        optionsSolid.node.id,
      );
    });
  },
  resolveNoteActionsSolid = function resolveNoteActionsSolid(
    optionsSolid: NoteActionsOptions,
  ): NoteActionHandlers {
    return {
      onDuplicate: nodeActionSolid(optionsSolid.onDuplicate, optionsSolid.node),
      onEditNote: noteEditActionSolid(
        optionsSolid.ownershipNote,
        optionsSolid.onEditNote,
        optionsSolid.node.id,
      ),
      onOpenSiblings: createNoteSiblingsActionSolid(optionsSolid),
      onReplaceNote: nodeActionSolid(
        optionsSolid.onReplaceNote,
        optionsSolid.node,
      ),
      onToggleOwned: createOwnershipToggleActionSolid(optionsSolid),
      owned: ownedStateSolid(optionsSolid.catalogState),
    };
  },
  showcaseItemsGridActionsModuleSolid = {
    catalogStateFor: catalogStateForSolid,
    isCatalogEntry: isCatalogEntrySolid,
    isContainer: isContainerSolid,
    isNoteNode: isNoteNodeSolid,
    nodeAction: nodeActionSolid,
    nodeCatalogState: nodeCatalogStateSolid,
    noteEditAction: noteEditActionSolid,
    optionalAction: optionalActionSolid,
    ownedState: ownedStateSolid,
    ownershipNoteFor: ownershipNoteForSolid,
    resolveNoteActions: resolveNoteActionsSolid,
    resolveReorderActions: resolveReorderActionsSolid,
    showcaseNodeLabel: showcaseNodeLabelSolid,
  };

export default showcaseItemsGridActionsModuleSolid;
