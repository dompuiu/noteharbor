import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";
import showcaseTreePlacementModule from "./showcase-tree-placement";

interface ShowcaseTreeActionsContext {
  readonly nodesReference: LockedReferenceObject<
    readonly DomainTypes.ShowcaseNode[]
  >;
  readonly refreshShowcases: (() => Promise<void>) | undefined;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setCategories: Dispatch<
    SetStateAction<readonly DomainTypes.Category[]>
  >;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
  readonly showcaseId: number;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface ShowcaseTreeActions {
  readonly handleDeleteSuggestion: (
    category: DomainTypes.Category,
  ) => Promise<void>;
  readonly placeCreated: (
    parentId: number | undefined,
    afterId: number | undefined,
    created: readonly DomainTypes.ShowcaseNode[],
  ) => Promise<void>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
}

interface PlacementReorder {
  readonly afterId: number | undefined;
  readonly desired: readonly number[];
  readonly parentId: number | undefined;
}

interface PlaceCreatedInput {
  readonly afterId: number | undefined;
  readonly created: readonly DomainTypes.ShowcaseNode[];
  readonly parentId: number | undefined;
}

const { appendChildren, reorderNodeTree, updateNodeTree } = showcaseTreeModule,
  { deleteCategory, getCategories, getShowcaseTree, reorderNodes } = apiModule,
  { errorText } = showcaseScreenModule,
  { placedIds } = showcaseTreePlacementModule,
  reportTreeError = function reportTreeError(
    context: ShowcaseTreeActionsContext,
    error: unknown,
    fallback: string,
  ): void {
    const message = errorText(error, fallback);
    context.setActionError(message);
    context.toastHost?.current?.show(message, "danger");
  },
  mergeServerNode = function mergeServerNode(
    node: DomainTypes.ShowcaseNode,
    updated: DomainTypes.ShowcaseNode,
  ): DomainTypes.ShowcaseNode {
    const returnValue = {
      ...node,
      ...updated,
      children: node.children,
    };
    return returnValue;
  },
  replaceNodeInTree = function replaceNodeInTree(
    current: readonly DomainTypes.ShowcaseNode[],
    updated: DomainTypes.ShowcaseNode,
  ): readonly DomainTypes.ShowcaseNode[] {
    const returnValue = updateNodeTree(current, updated.id, (node) =>
      mergeServerNode(node, updated),
    );
    return returnValue;
  },
  replaceTreeServerNode = function replaceTreeServerNode(
    context: ShowcaseTreeActionsContext,
    updated: DomainTypes.ShowcaseNode,
  ): void {
    if (!updated.id) {
      return;
    }
    context.setNodes((current) => replaceNodeInTree(current, updated));
  },
  handlePlaceFailure = async function handlePlaceFailure(
    context: ShowcaseTreeActionsContext,
    error: unknown,
  ): Promise<void> {
    reportTreeError(context, error, "Could not place the new item.");

    // The server created the nodes but kept them at the end. Refetch so
    // The canvas never claims an order the server did not accept.
    try {
      const tree = await getShowcaseTree(context.showcaseId);
      context.setNodes(tree.nodes);
    } catch {
      // The action error is already on screen.
    }
  },
  doesReorderForPlacement = async function doesReorderForPlacement(
    context: ShowcaseTreeActionsContext,
    placement: PlacementReorder,
  ): Promise<boolean> {
    if (placement.afterId === undefined) {
      return true;
    }

    try {
      await reorderNodes(
        context.showcaseId,
        placement.parentId,
        placement.desired,
      );
    } catch (error) {
      await handlePlaceFailure(context, error);
      return false;
    }
    return true;
  },
  refreshPlacedShowcases = async function refreshPlacedShowcases(
    context: ShowcaseTreeActionsContext,
  ): Promise<void> {
    if (!context.refreshShowcases) {
      return;
    }

    try {
      await context.refreshShowcases();
    } catch {
      // The write is already committed; a lagging refresh is best-effort.
    }
  },
  computePlacedOrder = function computePlacedOrder(
    context: ShowcaseTreeActionsContext,
    input: PlaceCreatedInput,
  ): readonly number[] {
    return placedIds({
      afterId: input.afterId,
      createdIds: input.created.map((node) => node.id),
      nodes: context.nodesReference.current,
      parentId: input.parentId,
    });
  },
  addCreatedNodes = function addCreatedNodes(
    current: readonly DomainTypes.ShowcaseNode[],
    input: PlaceCreatedInput,
    desired: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    let next = current;
    if (input.parentId !== undefined) {
      next = appendChildren(current, input.parentId, input.created);
    }
    if (next === current) {
      // The parent vanished during the request; fall back to the root.
      next = [...current, ...input.created];
    }
    return reorderNodeTree(next, input.parentId, desired);
  },
  doesReorderPlacedNodes = async function doesReorderPlacedNodes(
    context: ShowcaseTreeActionsContext,
    input: PlaceCreatedInput,
    desired: readonly number[],
  ): Promise<boolean> {
    return doesReorderForPlacement(context, {
      afterId: input.afterId,
      desired,
      parentId: input.parentId,
    });
  },
  placeCreated = async function placeCreated(
    context: ShowcaseTreeActionsContext,
    input: PlaceCreatedInput,
  ): Promise<void> {
    if (input.created.length === 0) {
      return;
    }
    const desired = computePlacedOrder(context, input);
    if (!(await doesReorderPlacedNodes(context, input, desired))) {
      return;
    }
    context.setNodes((current) => addCreatedNodes(current, input, desired));
    void refreshPlacedShowcases(context);
  },
  // The write is already committed; a lagging pool must not read as a failure.
  refreshCategoryPool = async function refreshCategoryPool(
    context: ShowcaseTreeActionsContext,
  ): Promise<void> {
    try {
      const pool = await getCategories();
      context.setCategories(pool.categories);
    } catch {
      // The canvas keeps its current suggestions.
    }
  },
  // An unused pool label can be deleted straight from the suggestion list; the
  // Dialog keeps itself open and the row disappears once the write lands.
  deleteTreeSuggestion = async function deleteTreeSuggestion(
    context: ShowcaseTreeActionsContext,
    category: DomainTypes.Category,
  ): Promise<void> {
    await deleteCategory(category.id);
    context.setCategories((current) =>
      current.filter((entry) => entry.id !== category.id),
    );
  },
  createTreeActions = function createTreeActions(
    context: ShowcaseTreeActionsContext,
  ): ShowcaseTreeActions {
    return {
      handleDeleteSuggestion: async (category) =>
        deleteTreeSuggestion(context, category),
      placeCreated: async (parentId, afterId, created) =>
        placeCreated(context, { afterId, created, parentId }),
      refreshCategoryPool: async () => refreshCategoryPool(context),
      replaceServerNode: (updated): void => {
        replaceTreeServerNode(context, updated);
      },
      reportActionError: (error, fallback): void => {
        reportTreeError(context, error, fallback);
      },
    };
  },
  useShowcaseTreeActions = function useShowcaseTreeActions(
    context: ShowcaseTreeActionsContext,
  ): ShowcaseTreeActions {
    return createTreeActions(context);
  };

export default useShowcaseTreeActions;
