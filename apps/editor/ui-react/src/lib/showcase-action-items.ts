import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type { NavigateFunction } from "react-router-dom";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import routesModule from "./routes";
import showcaseActionHelpersModule from "./showcase-action-helpers";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface ShowcaseItemActions {
  readonly handleClearCover: (
    groupingNode: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleDuplicateNode: (
    targetShowcaseId: number,
    parentId?: number,
  ) => Promise<void>;
  readonly handleEditShell: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleRemove: (node?: DomainTypes.ShowcaseNode) => Promise<void>;
  readonly handleSetCover: (
    noteNode: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
}

interface DuplicateCopyRequest {
  readonly parentId: number | undefined;
  readonly source: DomainTypes.ShowcaseNode;
  readonly targetShowcaseId: number;
}

interface ShowcaseItemActionsContext {
  readonly confirm: (options: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly displayNode: DomainTypes.ShowcaseNode | undefined;
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly navigate: NavigateFunction;
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly refreshShowcasesQuietly: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly urlDrillIds: readonly number[];
}

const { firstCatalogEntry, removedNodeBody } = showcaseActionHelpersModule,
  { deleteNode, duplicateNode, updateCatalogEntry, updateNode } = apiModule,
  { findNodeById } = showcaseScreenModule,
  { findParentId, removeNodeTree, showcaseNodeLabel } = showcaseTreeModule,
  { showcaseNodeSearch } = routesModule,
  findDuplicateSource = function findDuplicateSource(
    context: ShowcaseItemActionsContext,
  ): DomainTypes.ShowcaseNode | undefined {
    if (context.duplicateSourceId === undefined) {
      return undefined;
    }
    return findNodeById(context.nodesRef.current, context.duplicateSourceId);
  },
  duplicateNodeCopy = async function duplicateNodeCopy(
    context: ShowcaseItemActionsContext,
    request: DuplicateCopyRequest,
  ): Promise<DomainTypes.ShowcaseNode> {
    const target = context.showcases.find(
        (entry) => entry.id === request.targetShowcaseId,
      ),
      { node } = await duplicateNode(
        request.source.id,
        request.targetShowcaseId,
        request.parentId,
      );

    context.setActionError("");
    context.toastHost?.current?.show(
      `Duplicated ${node.name ?? request.source.name} to ${target?.name ?? "showcase"}`,
      "success",
    );
    return node;
  },
  findEditShellNode = function findEditShellNode(
    context: ShowcaseItemActionsContext,
  ): DomainTypes.ShowcaseNode | undefined {
    if (context.editShellId === undefined) {
      return undefined;
    }
    return findNodeById(context.nodesRef.current, context.editShellId);
  },
  doesConfirmNodeRemoval = async function doesConfirmNodeRemoval(
    context: ShowcaseItemActionsContext,
    node: DomainTypes.ShowcaseNode,
  ): Promise<boolean> {
    return context.confirm({
      body: removedNodeBody(node),
      cancelLabel: "Keep",
      confirmLabel: "Remove",
      title: `Remove “${showcaseNodeLabel(node)}” from this showcase?`,
    });
  },
  applyDeletedNode = function applyDeletedNode(
    context: ShowcaseItemActionsContext,
    node: DomainTypes.ShowcaseNode,
    parentId: number | undefined,
  ): void {
    context.setNodes((current) => removeNodeTree(current, node.id));
    context.setActionError("");
    void context.refreshShowcasesQuietly();
    if (context.urlDrillIds.includes(node.id)) {
      void context.navigate({ search: showcaseNodeSearch(parentId) });
    }
  },
  deleteRemovedNode = async function deleteRemovedNode(
    context: ShowcaseItemActionsContext,
    node: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    const parentId = findParentId(context.nodesRef.current, node.id);

    try {
      await deleteNode(node.id);
      applyDeletedNode(context, node, parentId);
    } catch (error) {
      context.reportActionError(error, "Could not remove the item.");
    }
  },
  handleDuplicateNode = async function handleDuplicateNode(
    context: ShowcaseItemActionsContext,
    targetShowcaseId: number,
    parentId?: number,
  ): Promise<void> {
    const source = findDuplicateSource(context);
    if (!source) {
      throw new Error("This item is no longer on the canvas.");
    }
    await duplicateNodeCopy(context, {
      parentId,
      source,
      targetShowcaseId,
    });
    // Only a Category copy touches the shared pool.
    if (source.node_type === "category") {
      await context.refreshCategoryPool();
    }
    void context.refreshShowcasesQuietly();
  },
  handleRemove = async function handleRemove(
    context: ShowcaseItemActionsContext,
    node?: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    if (!node || !(await doesConfirmNodeRemoval(context, node))) {
      return;
    }
    await deleteRemovedNode(context, node);
  },
  handleSetCover = async function handleSetCover(
    context: ShowcaseItemActionsContext,
    noteNode: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    if (context.displayNode?.node_type !== "grouping") {
      return;
    }
    const coverNoteId = noteNode.note_id ?? noteNode.note?.id ?? undefined;

    try {
      const { node } = await updateNode(context.displayNode.id, {
        cover_note_id: coverNoteId,
      });
      context.replaceServerNode(node);
      context.setActionError("");
    } catch (error) {
      context.reportActionError(error, "Could not set the cover.");
    }
  },
  handleClearCover = async function handleClearCover(
    context: ShowcaseItemActionsContext,
    groupingNode: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    try {
      const { node } = await updateNode(groupingNode.id, {
        cover_note_id: undefined,
      });
      context.replaceServerNode(node);
      context.setActionError("");
    } catch (error) {
      context.reportActionError(error, "Could not clear the cover.");
    }
  },
  handleEditShell = async function handleEditShell(
    context: ShowcaseItemActionsContext,
    entries: readonly DomainTypes.CatalogEntry[],
  ): Promise<void> {
    const target = findEditShellNode(context);
    if (!target) {
      return;
    }
    try {
      const { node } = await updateCatalogEntry(
        target.id,
        firstCatalogEntry(entries),
      );
      context.replaceServerNode(node);
      context.setActionError("");
    } catch (error) {
      context.reportActionError(error, "Could not save the placeholder.");
      throw error;
    }
  },
  createShowcaseItemActions = function createShowcaseItemActions(
    context: ShowcaseItemActionsContext,
  ): ShowcaseItemActions {
    return {
      handleClearCover: async (groupingNode): Promise<void> =>
        handleClearCover(context, groupingNode),
      handleDuplicateNode: async (targetShowcaseId, parentId): Promise<void> =>
        handleDuplicateNode(context, targetShowcaseId, parentId),
      handleEditShell: async (entries): Promise<void> =>
        handleEditShell(context, entries),
      handleRemove: async (node): Promise<void> => handleRemove(context, node),
      handleSetCover: async (noteNode): Promise<void> =>
        handleSetCover(context, noteNode),
    };
  };

export default createShowcaseItemActions;
