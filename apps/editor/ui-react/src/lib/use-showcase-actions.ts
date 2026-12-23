import { type Dispatch, type SetStateAction, useEffect, useRef } from "react";
import showcaseScreenModule, {
  type AddTarget,
  type CardFilter,
  type NameDialogState,
} from "./showcase-screen";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import routesModule from "./routes";
import showcaseNoteLabelsModule from "./showcase-note-labels";
import showcaseTreeModule from "./showcase-tree";
import { useNavigate } from "react-router-dom";

interface ShowcaseActionsTree {
  readonly categories: readonly DomainTypes.Category[];
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly placeCreated: (
    parentId: number | undefined,
    afterId: number | undefined,
    created: readonly DomainTypes.ShowcaseNode[],
  ) => Promise<void>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setAnnouncement: Dispatch<SetStateAction<string>>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
}

interface ShowcaseActionsDialogs {
  readonly addTarget: AddTarget | undefined;
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly replaceNodeId: number | undefined;
  readonly setReplaceNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly setSiblingTrayNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly siblingTrayNodeId: number | undefined;
}

interface UseShowcaseActionsOptions {
  readonly showcaseId: number;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly refreshShowcases?: () => Promise<void>;
  readonly confirm: (options: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tree: ShowcaseActionsTree;
  readonly dialogs: ShowcaseActionsDialogs;
  readonly urlDrillIds: readonly number[];
  readonly displayNode: DomainTypes.ShowcaseNode | undefined;
  readonly loading: boolean;
  readonly cardFilter: CardFilter;
}

interface MoveOrigin {
  readonly previousIndex: number;
  readonly previousParentId: number | undefined;
}

interface MoveAttempt {
  readonly destination: DomainTypes.ShowcaseNode | undefined;
  readonly origin: MoveOrigin;
  readonly parentId: number | undefined;
  readonly previous: readonly DomainTypes.ShowcaseNode[];
  readonly source: DomainTypes.ShowcaseNode;
  readonly sourceId: number;
}

interface MoveCompletionOptions extends MoveAttempt {
  readonly silent: boolean;
}

interface MoveNodeOptions {
  readonly parentId: number | undefined;
  readonly position: number;
  readonly silent?: boolean;
  readonly sourceId: number;
}

interface ReplaceTarget {
  readonly noteId: number;
  readonly target: DomainTypes.ShowcaseNode;
}

interface NoteOwnershipOptions {
  readonly announce?: boolean;
  readonly nodeId?: number;
}

interface OwnershipFocusTarget {
  readonly nodeId: number | undefined;
  readonly role: "check" | "ownership";
}

interface OwnershipContext {
  readonly announce: boolean;
  readonly label: string;
  readonly previous: boolean;
  readonly targetNodeId: number | undefined;
}

interface SiblingLabels {
  readonly replacementLabel: string;
  readonly oldLabel: string;
}

// Every write the canvas makes to the tree, grouped by the card it operates
// On. The tree hook owns loading and shared patches; the dialogs hook owns what
// Is open; this hook turns a menu or dialog choice into one request and one
// Toast.
const {
    appendPositionFor,
    findNodeIdForNote,
    findNodeIdPath,
    findParentId,
    isCatalogEntry,
    moveNodeTree,
    noteOwnedInTree,
    removeNodeTree,
    reorderNodeTree,
    setNoteOwned,
    showcaseNodeLabel,
  } = showcaseTreeModule,
  {
    createCatalogEntry,
    createShowcaseNode,
    deleteNode,
    duplicateNode,
    getShowcaseTree,
    moveNode,
    reorderNodes,
    replaceCatalogEntryWithNote,
    updateCatalogEntry,
    updateNode,
    updateNote,
  } = apiModule,
  { errorText, findNodeById, focusShowcaseControl, noteOwnershipPayload } =
    showcaseScreenModule,
  { showcaseNoteDisplayParts, showcaseNoteTitleParts } =
    showcaseNoteLabelsModule,
  { showcaseNodeSearch } = routesModule,
  firstCatalogEntry = function firstCatalogEntry(
    entries: readonly DomainTypes.CatalogEntry[],
  ): DomainTypes.CatalogEntry {
    return entries[0] ?? {};
  },
  resolveOwnershipFocusSelector = function resolveOwnershipFocusSelector(
    target: OwnershipFocusTarget,
    section: LockedReferenceObject<LockedHTMLElement | null>,
    cardFilter: CardFilter,
  ): string {
    const targetSelector =
      `.showcase-catalog-cell[data-showcase-node-id="${target.nodeId}"] ` +
      `[data-showcase-focus="${target.role}"]`;

    if (section.current?.querySelector(targetSelector)) {
      return targetSelector;
    }

    return `[data-showcase-filter="${cardFilter}"]`;
  },
  isShowcaseNodePayload = function isShowcaseNodePayload(
    payload: ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload,
  ): payload is ApiTypes.ShowcaseNodePayload {
    return "node" in payload;
  },
  isShowcaseNodesPayload = function isShowcaseNodesPayload(
    payload: ApiTypes.ShowcaseNodePayload | ApiTypes.ShowcaseNodesPayload,
  ): payload is ApiTypes.ShowcaseNodesPayload {
    return "nodes" in payload;
  },
  getShowcaseTreeOrUndefined = async function getShowcaseTreeOrUndefined(
    showcaseId: number,
  ): Promise<ApiTypes.ShowcaseTreePayload | undefined> {
    try {
      return await getShowcaseTree(showcaseId);
    } catch {
      return undefined;
    }
  },
  siblingsUnder = function siblingsUnder(
    previous: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentId === undefined) {
      return previous;
    }
    return findNodeById(previous, parentId)?.children ?? [];
  },
  categoryNodeValue = function categoryNodeValue(
    trimmed: string,
    match: DomainTypes.Category | undefined,
  ): Record<string, unknown> {
    if (match) {
      return { category_id: match.id, type: "category" };
    }

    return { name: trimmed, type: "category" };
  },
  // Client-side mirror of the move endpoint's placement rules. It keeps an
  // Impossible move from touching the canvas at all; the server stays the
  // Authority for anything this cannot see.
  placementSourceError = function placementSourceError(
    source: DomainTypes.ShowcaseNode,
    parentId: number | undefined,
  ): string {
    if (source.node_type === "category" && parentId !== undefined) {
      return "A category placement stays at the top level.";
    }

    if (source.node_type !== "category" && parentId === undefined) {
      return "That card needs a category or grouping.";
    }

    return "";
  },
  placementParentError = function placementParentError(
    source: DomainTypes.ShowcaseNode,
    parentId: number,
    current: readonly DomainTypes.ShowcaseNode[],
  ): string {
    const parent = findNodeById(current, parentId);

    if (
      !parent ||
      (parent.node_type !== "grouping" && parent.node_type !== "category")
    ) {
      return "That level can't hold items.";
    }

    if (
      parent.id === source.id ||
      findNodeIdPath(current, parent.id).includes(source.id)
    ) {
      return "A grouping can't move inside itself.";
    }

    return "";
  },
  resolveMoveDestination = function resolveMoveDestination(
    previous: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (parentId === undefined) {
      return undefined;
    }

    return findNodeById(previous, parentId);
  },
  moveOrigin = function moveOrigin(
    previous: readonly DomainTypes.ShowcaseNode[],
    sourceId: number,
  ): MoveOrigin {
    const previousParentId = findParentId(previous, sourceId),
      previousSiblings = siblingsUnder(previous, previousParentId);

    return {
      previousIndex: previousSiblings.findIndex((node) => node.id === sourceId),
      previousParentId,
    };
  },
  moveAnnouncement = function moveAnnouncement(
    destination: DomainTypes.ShowcaseNode | undefined,
    source: DomainTypes.ShowcaseNode,
  ): string {
    let text = "to the top level";

    if (destination) {
      text = `into “${destination.name}”`;
    }

    return `Moved “${showcaseNodeLabel(source)}” ${text}.`;
  },
  removedNodeBody = function removedNodeBody(
    node: DomainTypes.ShowcaseNode,
  ): string {
    if (node.node_type === "grouping") {
      return "The grouping and everything inside it leave this showcase. The notes stay in their collections.";
    }

    return "The card leaves this showcase. The note stays in its collection.";
  },
  replaceSuccessMessage = function replaceSuccessMessage(
    wasShell: boolean,
  ): string {
    if (wasShell) {
      return "Placeholder replaced with a note.";
    }

    return "Note replaced.";
  },
  replaceFailureMessage = function replaceFailureMessage(
    wasShell: boolean,
  ): string {
    if (wasShell) {
      return "Could not replace the shell.";
    }

    return "Could not replace the note.";
  },
  noteOwnershipRole = function noteOwnershipRole(
    isOwned: boolean,
  ): "check" | "ownership" {
    if (isOwned) {
      return "check";
    }

    return "ownership";
  },
  groupingMoveOutTarget = function groupingMoveOutTarget(
    current: readonly DomainTypes.ShowcaseNode[],
    parentId: number,
    nodeId: number,
  ): { destinationId: number; position: number } | undefined {
    const parent = findNodeById(current, parentId);

    if (parent?.node_type !== "grouping") {
      return undefined;
    }

    {
      const destinationId: number | undefined = findParentId(current, parentId);

      if (destinationId === undefined) {
        return undefined;
      }

      return {
        destinationId,
        position: appendPositionFor(
          findNodeById(current, destinationId)?.children ?? [],
          nodeId,
        ),
      };
    }
  },
  orderedNoteIds = function orderedNoteIds(
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ): readonly number[] {
    const byId = new Map(allNotes.map((note) => [note.id, note]));

    return noteIds.filter(
      (noteId) => Number.isInteger(noteId) && byId.has(noteId),
    );
  },
  writeSwappedNode = async function writeSwappedNode(
    nodeId: number,
    noteId: number,
    isFromShell: boolean,
  ): Promise<DomainTypes.ShowcaseNode> {
    if (isFromShell) {
      const { node } = await replaceCatalogEntryWithNote(nodeId, noteId);
      return node;
    }

    const { node } = await updateNode(nodeId, { note_id: noteId });
    return node;
  },
  swapFailureMessage = function swapFailureMessage(
    isFromShell: boolean,
  ): string {
    if (isFromShell) {
      return "The placeholder was not replaced.";
    }

    return "The note was not replaced.";
  },
  siblingReplacementLabels = function siblingReplacementLabels(
    target: DomainTypes.ShowcaseNode,
    sibling: DomainTypes.Note,
  ): SiblingLabels {
    return {
      oldLabel: showcaseNoteTitleParts(target.note ?? {}).join(" · ") || "Note",
      replacementLabel:
        showcaseNoteTitleParts(sibling).join(" · ") || "the sibling",
    };
  },
  requireAddTargetParentId = function requireAddTargetParentId(
    addTarget: AddTarget | undefined,
    message: string,
  ): number {
    const parentId = addTarget?.parent.id;

    if (addTarget === undefined || parentId === undefined || parentId === 0) {
      throw new Error(message);
    }
    return parentId;
  },
  resolveAddNotes = function resolveAddNotes(
    addTarget: AddTarget | undefined,
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ): {
    readonly afterId: number | undefined;
    readonly orderedIds: readonly number[];
    readonly parentId: number;
  } {
    const parentId = requireAddTargetParentId(
      addTarget,
      "Notes need a category or grouping.",
    );
    return {
      afterId: addTarget?.afterId,
      orderedIds: orderedNoteIds(noteIds, allNotes),
      parentId,
    };
  },
  useShowcaseActions = function useShowcaseActions(
    options: UseShowcaseActionsOptions,
  ): {
    handleAddCategory: (name: string) => Promise<void>;
    handleAddGrouping: (name: string) => Promise<void>;
    handleAddNotes: (
      noteIds: readonly number[],
      allNotes: readonly DomainTypes.Note[],
    ) => Promise<void>;
    handleAddShells: (
      entries: readonly DomainTypes.CatalogEntry[],
    ) => Promise<void>;
    handleClearCover: (groupingNode: DomainTypes.ShowcaseNode) => Promise<void>;
    handleDuplicateNode: (
      targetShowcaseId: number,
      parentId?: number,
    ) => Promise<void>;
    handleEditShell: (
      entries: readonly DomainTypes.CatalogEntry[],
    ) => Promise<void>;
    handleMoveCategory: (
      node: DomainTypes.ShowcaseNode,
      direction: number,
    ) => Promise<void>;
    handleMoveNode: (
      sourceId: number,
      parentId: number | undefined,
      position: number,
    ) => Promise<boolean>;
    handleMoveOut: (node: DomainTypes.ShowcaseNode) => void;
    handleOwnershipToggle: (
      note: DomainTypes.Note | undefined,
      isOwned: boolean,
      nodeId?: number,
    ) => void;
    handleRemove: (node?: DomainTypes.ShowcaseNode) => Promise<void>;
    handleReorder: (
      parentId: number | undefined,
      orderedIds: readonly number[],
    ) => Promise<void>;
    handleReplaceNode: (noteIds: readonly number[]) => Promise<void>;
    handleSetCover: (noteNode: DomainTypes.ShowcaseNode) => Promise<void>;
    handleSiblingReplace: (sibling: DomainTypes.Note) => Promise<void>;
    submitNameDialog: (trimmed: string) => Promise<void>;
  } {
    const {
        showcaseId,
        showcases,
        refreshShowcases,
        confirm,
        toastHost,
        sectionRef,
        tree,
        dialogs,
        urlDrillIds,
        displayNode,
        loading,
        cardFilter,
      } = options,
      navigate = useNavigate(),
      {
        nodes,
        nodesRef,
        categories,
        setNodes,
        setActionError,
        setAnnouncement,
        reportActionError,
        replaceServerNode,
        placeCreated,
        refreshCategoryPool,
      } = tree,
      ownershipFocusReference = useRef<
        | {
            nodeId: number | undefined;
            role: "check" | "ownership";
          }
        | undefined
      >(undefined),
      {
        addTarget,
        nameDialog,
        replaceNodeId,
        setReplaceNodeId,
        editShellId,
        duplicateSourceId,
        siblingTrayNodeId,
        setSiblingTrayNodeId,
      } = dialogs,
      refreshShowcasesQuietly =
        async function refreshShowcasesQuietly(): Promise<void> {
          if (!refreshShowcases) {
            return;
          }

          try {
            await refreshShowcases();
          } catch {
            // A stale showcase list does not fail the card action.
          }
        },
      handleReorder = async function handleReorder(
        parentId: number | undefined,
        orderedIds: readonly number[],
      ): Promise<void> {
        const previous = nodesRef.current;

        setNodes((current) => reorderNodeTree(current, parentId, orderedIds));

        try {
          await reorderNodes(showcaseId, parentId, orderedIds);
          setActionError("");
        } catch (error) {
          setNodes(previous);
          reportActionError(error, "Could not reorder the items.");
        }
      },
      findMatchingCategory = function findMatchingCategory(
        trimmed: string,
      ): DomainTypes.Category | undefined {
        return categories.find(
          (entry) => entry.name.toLowerCase() === trimmed.toLowerCase(),
        );
      },
      isCategoryAlreadyPlaced = function isCategoryAlreadyPlaced(
        match: DomainTypes.Category | undefined,
        trimmed: string,
      ): boolean {
        if (match) {
          return nodes.some((entry) => entry.category_id === match.id);
        }

        return nodes.some((entry) => {
          const isReturnValue =
            entry.node_type === "category" &&
            (entry.name ?? "").toLowerCase() === trimmed.toLowerCase();
          return isReturnValue;
        });
      },
      appendNewCategory = async function appendNewCategory(
        trimmed: string,
        match: DomainTypes.Category | undefined,
      ): Promise<void> {
        const value = categoryNodeValue(trimmed, match),
          result = await createShowcaseNode(showcaseId, value);

        if (!isShowcaseNodePayload(result)) {
          throw new Error("The category response was not a node.");
        }

        setNodes((current) => [...current, result.node]);
      },
      matchForNewCategory = function matchForNewCategory(
        trimmed: string,
      ): DomainTypes.Category | undefined {
        const match = findMatchingCategory(trimmed);

        if (isCategoryAlreadyPlaced(match, trimmed)) {
          throw new Error("This category is already in the showcase.");
        }

        return match;
      },
      handleAddCategory = async function handleAddCategory(
        name: string,
      ): Promise<void> {
        const trimmed = name.trim();

        if (!trimmed) {
          throw new Error("Category name is required.");
        }

        await appendNewCategory(trimmed, matchForNewCategory(trimmed));
        setActionError("");

        await refreshCategoryPool();
        void refreshShowcasesQuietly();
      },
      movePlacementError = function movePlacementError(
        sourceId: number,
        parentId: number | undefined,
      ): string {
        const source = findNodeById(nodesRef.current, sourceId);

        if (!source) {
          return "The card is no longer here.";
        }

        {
          const sourceError = placementSourceError(source, parentId);

          if (sourceError) {
            return sourceError;
          }

          if (parentId !== undefined) {
            return placementParentError(source, parentId, nodesRef.current);
          }

          return "";
        }
      },
      doesRejectMove = function doesRejectMove(message: string): false {
        setActionError(message);
        setAnnouncement(`Move refused. ${message}`);
        toastHost?.current?.show(message, "danger");
        return false;
      },
      applyOptimisticMove = function applyOptimisticMove(
        sourceId: number,
        parentId: number | undefined,
        position: number,
      ): void {
        setNodes((current) => {
          const returnValue = moveNodeTree(current, {
            index: position,
            nodeId: sourceId,
            parentId,
          });
          return returnValue;
        });
      },
      completeStartMove = function completeStartMove({
        parentId,
        position,
        previous,
        source,
        sourceId,
      }: {
        readonly parentId: number | undefined;
        readonly position: number;
        readonly previous: readonly DomainTypes.ShowcaseNode[];
        readonly source: DomainTypes.ShowcaseNode;
        readonly sourceId: number;
      }): MoveAttempt | false {
        const placementError = movePlacementError(sourceId, parentId);

        if (placementError) {
          return doesRejectMove(placementError);
        }

        {
          const destination = resolveMoveDestination(previous, parentId),
            origin = moveOrigin(previous, sourceId);

          applyOptimisticMove(sourceId, parentId, position);

          return { destination, origin, parentId, previous, source, sourceId };
        }
      },
      startMove = function startMove(
        sourceId: number,
        parentId: number | undefined,
        position: number,
      ): MoveAttempt | false {
        const previous = nodesRef.current,
          source = findNodeById(previous, sourceId);

        if (!source) {
          return false;
        }

        return completeStartMove({
          parentId,
          position,
          previous,
          source,
          sourceId,
        });
      },
      focusMovedParent = function focusMovedParent(
        parentId: number | undefined,
      ): void {
        if (parentId !== undefined) {
          focusShowcaseControl(
            sectionRef,
            `[data-showcase-node-id="${parentId}"]`,
          );
        }
      },
      doesReportMoveFailure = function doesReportMoveFailure(
        previous: readonly DomainTypes.ShowcaseNode[],
        error: unknown,
      ): false {
        setNodes(previous);
        reportActionError(error, "Could not move the item.");
        return false;
      },
      doesCompleteMove = function doesCompleteMove(
        options: MoveCompletionOptions,
        undo: () => void,
      ): boolean {
        setActionError("");

        if (options.silent) {
          setAnnouncement("Move undone.");
          return true;
        }

        const message = moveAnnouncement(options.destination, options.source);

        setAnnouncement(message);
        toastHost?.current?.show(message, "success", {
          label: "Undo",
          onClick: undo,
        });
        focusMovedParent(options.parentId);

        return true;
      },
      findDuplicateSource = function findDuplicateSource():
        | DomainTypes.ShowcaseNode
        | undefined {
        if (duplicateSourceId === undefined) {
          return undefined;
        }

        return findNodeById(nodesRef.current, duplicateSourceId);
      },
      duplicateNodeCopy = async function duplicateNodeCopy(
        source: DomainTypes.ShowcaseNode,
        targetShowcaseId: number,
        parentId: number | undefined,
      ): Promise<DomainTypes.ShowcaseNode> {
        const target = showcases.find((entry) => entry.id === targetShowcaseId),
          // The copy lives in the target: the source canvas stays exactly as it is.
          // `parentId` is undefined for a Category, and the client omits it there.
          { node } = await duplicateNode(source.id, targetShowcaseId, parentId);

        setActionError("");
        toastHost?.current?.show(
          `Duplicated ${node.name ?? source.name} to ${target?.name ?? "showcase"}`,
          "success",
        );

        return node;
      },
      renameShowcaseNode = async function renameShowcaseNode(
        target: DomainTypes.ShowcaseNode,
        trimmed: string,
      ): Promise<void> {
        const { node } = await updateNode(target.id, { name: trimmed });

        replaceServerNode(node);
        setActionError("");

        if (target.node_type !== "category") {
          return;
        }

        // The rename is already committed; a lagging pool must not read as one.
        await refreshCategoryPool();
        void refreshShowcasesQuietly();
      },
      findEditShellNode = function findEditShellNode():
        | DomainTypes.ShowcaseNode
        | undefined {
        if (editShellId === undefined) {
          return undefined;
        }

        return findNodeById(nodesRef.current, editShellId);
      },
      doesConfirmNodeRemoval = async function doesConfirmNodeRemoval(
        node: DomainTypes.ShowcaseNode,
      ): Promise<boolean> {
        const bodyValue = removedNodeBody(node);

        return confirm({
          body: bodyValue,
          cancelLabel: "Keep",
          confirmLabel: "Remove",
          title: `Remove “${showcaseNodeLabel(node)}” from this showcase?`,
        });
      },
      deleteRemovedNode = async function deleteRemovedNode(
        node: DomainTypes.ShowcaseNode,
      ): Promise<void> {
        const parentId: number | undefined = findParentId(
            nodesRef.current,
            node.id,
          ),
          applyDeletedNode = function applyDeletedNode(): void {
            setNodes((current) => removeNodeTree(current, node.id));
            setActionError("");
            void refreshShowcasesQuietly();

            const onCurrentPath = urlDrillIds.includes(node.id);

            if (onCurrentPath) {
              void navigate({ search: showcaseNodeSearch(parentId) });
            }
          };

        try {
          await deleteNode(node.id);
          applyDeletedNode();
        } catch (error) {
          reportActionError(error, "Could not remove the item.");
        }
      },
      findReplaceTarget = function findReplaceTarget(
        noteIds: readonly number[],
      ): ReplaceTarget | undefined {
        if (replaceNodeId === undefined) {
          return undefined;
        }

        const target = findNodeById(nodesRef.current, replaceNodeId),
          noteId = noteIds.at(0);

        if (!target || noteId === undefined) {
          return undefined;
        }

        return { noteId, target };
      },
      completeReplacement = function completeReplacement(
        wasShell: boolean,
      ): void {
        setReplaceNodeId(undefined);
        setActionError("");
        void refreshShowcasesQuietly();
        toastHost?.current?.show(replaceSuccessMessage(wasShell), "success");
      },
      ownershipContext = function ownershipContext(
        note: DomainTypes.Note,
        options: NoteOwnershipOptions,
      ): OwnershipContext {
        const { nodeId, announce = true } = options,
          previous = noteOwnedInTree(nodes, note.id) ?? note.owned,
          targetNodeId = nodeId ?? findNodeIdForNote(nodes, note.id);

        return {
          announce,
          label: showcaseNoteDisplayParts(note).join(" · ") || "Note",
          previous,
          targetNodeId,
        };
      },
      commitOwnershipUpdate = async function commitOwnershipUpdate(
        note: DomainTypes.Note,
        isOwned: boolean,
      ): Promise<void> {
        await updateNote(
          note.id,
          noteOwnershipPayload(note, isOwned),
          note.collection_id,
        );
        void refreshShowcasesQuietly();
      },
      showOwnershipToast = function showOwnershipToast(
        label: string,
        isOwned: boolean,
        undo: () => void,
      ): void {
        let text = "not owned";

        if (isOwned) {
          text = "owned";
        }

        toastHost?.current?.show(`${label} marked ${text}`, "success", {
          label: "Undo",
          onClick: undo,
        });
      },
      restoreOwnership = function restoreOwnership(
        noteId: number,
        isPrevious: boolean,
        error: unknown,
      ): void {
        setNodes((current) => setNoteOwned(current, noteId, isPrevious));
        toastHost?.current?.show(
          errorText(error, "Could not update ownership."),
          "danger",
        );
      },
      createAndPlaceNotes = async function createAndPlaceNotes(
        orderedIds: readonly number[],
        parentId: number,
        afterId: number | undefined,
      ): Promise<void> {
        const result = await createShowcaseNode(showcaseId, {
          note_ids: orderedIds,
          parent_id: parentId,
          type: "notes",
        });

        if (!isShowcaseNodesPayload(result)) {
          throw new Error("The notes response was not a node list.");
        }

        await placeCreated(parentId, afterId, result.nodes);
        setActionError("");
      },
      createdShellNodes = async function createdShellNodes(
        entries: readonly DomainTypes.CatalogEntry[],
        parentId: number,
      ): Promise<readonly DomainTypes.ShowcaseNode[]> {
        const created: DomainTypes.ShowcaseNode[] = [];

        for (const entry of entries) {
          const result = await createCatalogEntry(showcaseId, {
            entry,
            parentId,
          });

          if (!isShowcaseNodePayload(result)) {
            throw new Error("The placeholder response was not a node.");
          }

          created.push(result.node);
        }

        return created;
      },
      findSwappedNode = async function findSwappedNode(
        nodeId: number,
        noteId: number,
        candidate: DomainTypes.ShowcaseNode,
      ): Promise<DomainTypes.ShowcaseNode | undefined> {
        if (candidate.node_type === "note" && candidate.note_id === noteId) {
          return candidate;
        }

        const tree = await getShowcaseTreeOrUndefined(showcaseId);

        if (tree === undefined) {
          return undefined;
        }

        setNodes(tree.nodes);

        return findNodeById(tree.nodes, nodeId);
      };

    // Reparent one card. The optimistic tree move lands first; a failed write
    // Restores the previous tree so the canvas never claims an order the server
    // Did not accept. `position` is the final zero-based sibling index.
    {
      const shouldPerformNodeMove = async ({
          parentId,
          position,
          silent = false,
          sourceId,
        }: MoveNodeOptions): Promise<boolean> => {
          const attempt = startMove(sourceId, parentId, position);

          if (attempt === false) {
            return false;
          }

          try {
            await moveNode(sourceId, parentId, position);
            return doesCompleteMove({ ...attempt, silent }, () => {
              void shouldPerformNodeMove({
                parentId: attempt.origin.previousParentId,
                position: attempt.origin.previousIndex,
                silent: true,
                sourceId: attempt.sourceId,
              });
            });
          } catch (error) {
            return doesReportMoveFailure(attempt.previous, error);
          }
        },
        shouldMoveNode = async (
          sourceId: number,
          parentId: number | undefined,
          position: number,
        ): Promise<boolean> =>
          shouldPerformNodeMove({ parentId, position, sourceId }),
        // The menu's one-level step out. A card inside a grouping lands at the end
        // Of its grandparent (the grouping's category, or the grouping above it);
        // Categories and cards already on a level have nothing to step out of, so
        // Their menu never offers it.
        handleMoveOut = function handleMoveOut(
          node: DomainTypes.ShowcaseNode,
        ): void {
          const { current } = nodesRef,
            parentId: number | undefined = findParentId(current, node.id);

          if (parentId === undefined) {
            return;
          }

          {
            const target = groupingMoveOutTarget(current, parentId, node.id);

            if (!target) {
              return;
            }

            void shouldMoveNode(node.id, target.destinationId, target.position);
          }
        },
        handleAddNotes = async function handleAddNotes(
          noteIds: readonly number[],
          allNotes: readonly DomainTypes.Note[],
        ): Promise<void> {
          const { afterId, orderedIds, parentId } = resolveAddNotes(
            addTarget,
            noteIds,
            allNotes,
          );

          if (orderedIds.length === 0) {
            return;
          }

          try {
            await createAndPlaceNotes(orderedIds, parentId, afterId);
          } catch (error) {
            reportActionError(error, "Could not add the notes.");
            throw error;
          }
        },
        handleAddShells = async function handleAddShells(
          entries: readonly DomainTypes.CatalogEntry[],
        ): Promise<void> {
          const parentId = requireAddTargetParentId(
              addTarget,
              "A placeholder needs a category or grouping.",
            ),
            afterId = addTarget?.afterId;

          try {
            const created = await createdShellNodes(entries, parentId);

            await placeCreated(parentId, afterId, created);
            setActionError("");
          } catch (error) {
            reportActionError(error, "Could not add the placeholders.");
            throw error;
          }
        },
        handleAddGrouping = async function handleAddGrouping(
          name: string,
        ): Promise<void> {
          const parentId = requireAddTargetParentId(
              addTarget,
              "A grouping needs a category or grouping.",
            ),
            result = await createShowcaseNode(showcaseId, {
              name,
              parent_id: parentId,
              type: "grouping",
            });

          if (!isShowcaseNodePayload(result)) {
            throw new Error("The grouping response was not a node.");
          }

          await placeCreated(parentId, addTarget?.afterId, [result.node]);
          setActionError("");
        },
        submitNameDialog = async function submitNameDialog(
          trimmed: string,
        ): Promise<void> {
          if (!nameDialog) {
            return;
          }

          if (nameDialog.kind === "add-category") {
            await handleAddCategory(trimmed);
            return;
          }

          const target = findNodeById(nodesRef.current, nameDialog.node.id);

          if (!target || trimmed === target.name) {
            return;
          }

          // The dialog owns the error line for a failed rename; adding a banner or
          // Toast here would show the same message twice.
          await renameShowcaseNode(target, trimmed);
        },
        handleDuplicateNode = async function handleDuplicateNode(
          targetShowcaseId: number,
          parentId?: number,
        ): Promise<void> {
          const source = findDuplicateSource();

          if (!source) {
            throw new Error("This item is no longer on the canvas.");
          }

          await duplicateNodeCopy(source, targetShowcaseId, parentId);

          // Only a Category copy touches the shared pool.
          if (source.node_type === "category") {
            await refreshCategoryPool();
          }
          void refreshShowcasesQuietly();
        },
        handleMoveCategory = async function handleMoveCategory(
          node: DomainTypes.ShowcaseNode,
          direction: number,
        ): Promise<void> {
          const ids = nodesRef.current.map((entry) => entry.id),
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
          await handleReorder(undefined, ids);
        },
        handleRemove = async function handleRemove(
          node?: DomainTypes.ShowcaseNode,
        ): Promise<void> {
          if (!node) {
            return;
          }

          const confirmed = await doesConfirmNodeRemoval(node);

          if (!confirmed) {
            return;
          }

          await deleteRemovedNode(node);
        },
        handleSetCover = async function handleSetCover(
          noteNode: DomainTypes.ShowcaseNode,
        ): Promise<void> {
          if (displayNode?.node_type !== "grouping") {
            return;
          }

          const coverNoteId =
            noteNode.note_id ?? noteNode.note?.id ?? undefined;

          try {
            const { node } = await updateNode(displayNode.id, {
              cover_note_id: coverNoteId,
            });
            replaceServerNode(node);
            setActionError("");
          } catch (error) {
            reportActionError(error, "Could not set the cover.");
          }
        },
        handleClearCover = async function handleClearCover(
          groupingNode: DomainTypes.ShowcaseNode,
        ): Promise<void> {
          try {
            const { node } = await updateNode(groupingNode.id, {
              cover_note_id: undefined,
            });
            replaceServerNode(node);
            setActionError("");
          } catch (error) {
            reportActionError(error, "Could not clear the cover.");
          }
        },
        handleEditShell = async function handleEditShell(
          entries: readonly DomainTypes.CatalogEntry[],
        ): Promise<void> {
          const target = findEditShellNode();

          if (!target) {
            return;
          }

          try {
            const { node } = await updateCatalogEntry(
              target.id,
              firstCatalogEntry(entries),
            );

            replaceServerNode(node);
            setActionError("");
          } catch (error) {
            reportActionError(error, "Could not save the placeholder.");
            throw error;
          }
        },
        // A shell converts to a note; a note card swaps the note it presents. Both
        // Keep the node's id, parent, and position. A write that answers 200 without
        // Converting the node is not a success: adopt the server's tree so the canvas
        // Shows what the server actually holds before the mismatch is reported.
        swapNodeNote = async function swapNodeNote(
          nodeId: number,
          noteId: number,
          { fromShell = false }: { readonly fromShell?: boolean } = {},
        ): Promise<DomainTypes.ShowcaseNode> {
          const node = await writeSwappedNode(nodeId, noteId, fromShell),
            replaced = await findSwappedNode(nodeId, noteId, node);

          if (replaced?.node_type !== "note" || replaced.note_id !== noteId) {
            throw new Error(swapFailureMessage(fromShell));
          }

          replaceServerNode(replaced);
          return replaced;
        },
        handleReplaceNode = async function handleReplaceNode(
          noteIds: readonly number[],
        ): Promise<void> {
          const replacement = findReplaceTarget(noteIds);

          if (!replacement) {
            return;
          }

          {
            const wasShell = isCatalogEntry(replacement.target);

            try {
              await swapNodeNote(replacement.target.id, replacement.noteId, {
                fromShell: wasShell,
              });
              completeReplacement(wasShell);
            } catch (error) {
              reportActionError(error, replaceFailureMessage(wasShell));
              throw error;
            }
          }
        };

      {
        const applyNoteOwnership = async (
            note: DomainTypes.Note,
            isOwned: boolean,
            options: NoteOwnershipOptions = {},
          ): Promise<void> => {
            const context = ownershipContext(note, options),
              announceOwnership = function announceOwnership(): void {
                if (!context.announce) {
                  return;
                }

                showOwnershipToast(context.label, isOwned, () => {
                  void applyNoteOwnership(note, context.previous, {
                    announce: false,
                    nodeId: context.targetNodeId,
                  });
                });
              };

            setNodes((current) => setNoteOwned(current, note.id, isOwned));
            ownershipFocusReference.current = {
              nodeId: context.targetNodeId,
              role: noteOwnershipRole(isOwned),
            };

            try {
              await commitOwnershipUpdate(note, isOwned);
              announceOwnership();
            } catch (error) {
              restoreOwnership(note.id, context.previous, error);
            }
          },
          revertSiblingSwap = async function revertSiblingSwap(
            targetId: number,
            previousNoteId: number,
          ): Promise<void> {
            try {
              await swapNodeNote(targetId, previousNoteId);
            } catch (error) {
              toastHost?.current?.show(
                errorText(error, "Could not undo the replacement."),
                "danger",
              );
            }
          },
          finishSiblingReplace = function finishSiblingReplace(
            target: DomainTypes.ShowcaseNode,
            previousNoteId: number,
            sibling: DomainTypes.Note,
          ): void {
            const { replacementLabel, oldLabel } = siblingReplacementLabels(
              target,
              sibling,
            );

            setSiblingTrayNodeId(undefined);
            setActionError("");
            void refreshShowcasesQuietly();
            toastHost?.current?.show(
              `Replaced ${oldLabel} with ${replacementLabel}.`,
              "success",
              {
                label: "Undo",
                onClick: () => {
                  void revertSiblingSwap(target.id, previousNoteId);
                },
              },
            );
          },
          handleOwnershipToggle = function handleOwnershipToggle(
            note: DomainTypes.Note | undefined,
            isOwned: boolean,
            nodeId?: number,
          ): void {
            if (note) {
              void applyNoteOwnership(note, isOwned, { nodeId });
            }
          },
          handleSiblingReplace = async function handleSiblingReplace(
            sibling: DomainTypes.Note,
          ): Promise<void> {
            const target = findNodeById(nodesRef.current, siblingTrayNodeId),
              previousNoteId = target?.note_id;

            if (!target || previousNoteId === undefined) {
              return;
            }

            try {
              await swapNodeNote(target.id, sibling.id);
              finishSiblingReplace(target, previousNoteId, sibling);
            } catch (error) {
              reportActionError(error, "Could not replace the note.");
            }
          };

        useEffect(() => {
          const target = ownershipFocusReference.current;

          if (target?.nodeId === undefined || loading) {
            return;
          }

          ownershipFocusReference.current = undefined;
          focusShowcaseControl(
            sectionRef,
            resolveOwnershipFocusSelector(target, sectionRef, cardFilter),
          );
        }, [cardFilter, loading, nodes, sectionRef]);

        return {
          handleAddCategory,
          handleAddGrouping,
          handleAddNotes,
          handleAddShells,
          handleClearCover,
          handleDuplicateNode,
          handleEditShell,
          handleMoveCategory,
          handleMoveNode: shouldMoveNode,
          handleMoveOut,
          handleOwnershipToggle,
          handleRemove,
          handleReorder,
          handleReplaceNode,
          handleSetCover,
          handleSiblingReplace,
          submitNameDialog,
        };
      }
    }
  };

export default useShowcaseActions;
