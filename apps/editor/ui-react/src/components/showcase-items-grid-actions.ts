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
  createReorderMoveAction = function createReorderMoveAction(
    options: ReorderActionsOptions,
    direction: number,
  ): (() => void) | undefined {
    return optionalAction(options.reorderEnabled, () => {
      options.moveNode(options.node, direction);
    });
  },
  createReorderMoveIntoAction = function createReorderMoveIntoAction(
    options: ReorderActionsOptions,
  ): (() => void) | undefined {
    return optionalAction(
      options.reorderEnabled && Boolean(options.onMoveInto),
      () => {
        options.onMoveInto?.(options.node);
      },
    );
  },
  createReorderMoveOutAction = function createReorderMoveOutAction(
    options: ReorderActionsOptions,
  ): (() => void) | undefined {
    return optionalAction(
      options.reorderEnabled &&
        options.isGroupingParent &&
        Boolean(options.onMoveOut),
      () => {
        options.onMoveOut?.(options.node);
      },
    );
  },
  resolveReorderActions = function resolveReorderActions(
    options: ReorderActionsOptions,
  ): ReorderActionHandlers {
    return {
      onMoveDown: createReorderMoveAction(options, 1),
      onMoveInto: createReorderMoveIntoAction(options),
      onMoveOut: createReorderMoveOutAction(options),
      onMoveUp: createReorderMoveAction(options, -1),
    };
  },
  createNoteSiblingsAction = function createNoteSiblingsAction(
    options: NoteActionsOptions,
  ): (() => void) | undefined {
    return optionalAction(
      options.isNote && Boolean(options.onOpenSiblings),
      () => {
        options.onOpenSiblings?.(options.node);
      },
    );
  },
  createOwnershipToggleAction = function createOwnershipToggleAction(
    options: NoteActionsOptions,
  ): (() => void) | undefined {
    return optionalAction(Boolean(options.catalogState), () => {
      options.onOwnershipToggle?.(
        options.ownershipNote,
        options.catalogState !== "owned",
        options.node.id,
      );
    });
  },
  resolveNoteActions = function resolveNoteActions(
    options: NoteActionsOptions,
  ): NoteActionHandlers {
    return {
      onDuplicate: nodeAction(options.onDuplicate, options.node),
      onEditNote: noteEditAction(
        options.ownershipNote,
        options.onEditNote,
        options.node.id,
      ),
      onOpenSiblings: createNoteSiblingsAction(options),
      onReplaceNote: nodeAction(options.onReplaceNote, options.node),
      onToggleOwned: createOwnershipToggleAction(options),
      owned: ownedState(options.catalogState),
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
