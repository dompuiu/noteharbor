import type { Dispatch, SetStateAction } from "react";
import showcaseScreenModule, { type NameDialogState } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import showcaseActionHelpersModule from "./showcase-action-helpers";
import showcaseTreeModule from "./showcase-tree";

interface ShowcaseCategoryContext {
  readonly categories: readonly DomainTypes.Category[];
  readonly nameDialog: NameDialogState | undefined;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly refreshShowcasesQuietly: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
  readonly showcaseId: number;
}

interface ShowcaseCategoryActions {
  readonly handleAddCategory: (name: string) => Promise<void>;
  readonly handleMoveCategory: (
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ) => Promise<void>;
  readonly handleReorder: (
    parentId: number | undefined,
    orderedIds: readonly number[],
  ) => Promise<void>;
  readonly submitNameDialog: (trimmed: string) => Promise<void>;
}

const { categoryNodeValue, isShowcaseNodePayload } =
    showcaseActionHelpersModule,
  { createShowcaseNode, reorderNodes, updateNode } = apiModule,
  { findNodeById } = showcaseScreenModule,
  { reorderNodeTree } = showcaseTreeModule,
  handleReorder = async function handleReorder(
    context: ShowcaseCategoryContext,
    parentId: number | undefined,
    orderedIds: readonly number[],
  ): Promise<void> {
    const previous = context.nodesRef.current;

    context.setNodes((current) =>
      reorderNodeTree(current, parentId, orderedIds),
    );
    try {
      await reorderNodes(context.showcaseId, parentId, orderedIds);
      context.setActionError("");
    } catch (error) {
      context.setNodes(previous);
      context.reportActionError(error, "Could not reorder the items.");
    }
  },
  findMatchingCategory = function findMatchingCategory(
    context: ShowcaseCategoryContext,
    trimmed: string,
  ): DomainTypes.Category | undefined {
    return context.categories.find(
      (entry) => entry.name.toLowerCase() === trimmed.toLowerCase(),
    );
  },
  isCategoryAlreadyPlaced = function isCategoryAlreadyPlaced(
    context: ShowcaseCategoryContext,
    match: DomainTypes.Category | undefined,
    trimmed: string,
  ): boolean {
    if (match) {
      return context.nodes.some((entry) => entry.category_id === match.id);
    }
    return context.nodes.some((entry) => {
      const isReturnValue =
        entry.node_type === "category" &&
        (entry.name ?? "").toLowerCase() === trimmed.toLowerCase();
      return isReturnValue;
    });
  },
  appendNewCategory = async function appendNewCategory(
    context: ShowcaseCategoryContext,
    trimmed: string,
    match: DomainTypes.Category | undefined,
  ): Promise<void> {
    const value = categoryNodeValue(trimmed, match),
      result = await createShowcaseNode(context.showcaseId, value);

    if (!isShowcaseNodePayload(result)) {
      throw new Error("The category response was not a node.");
    }
    context.setNodes((current) => [...current, result.node]);
  },
  matchForNewCategory = function matchForNewCategory(
    context: ShowcaseCategoryContext,
    trimmed: string,
  ): DomainTypes.Category | undefined {
    const match = findMatchingCategory(context, trimmed);

    if (isCategoryAlreadyPlaced(context, match, trimmed)) {
      throw new Error("This category is already in the showcase.");
    }
    return match;
  },
  handleAddCategory = async function handleAddCategory(
    context: ShowcaseCategoryContext,
    name: string,
  ): Promise<void> {
    const trimmed = name.trim();

    if (!trimmed) {
      throw new Error("Category name is required.");
    }
    await appendNewCategory(
      context,
      trimmed,
      matchForNewCategory(context, trimmed),
    );
    context.setActionError("");
    await context.refreshCategoryPool();
    void context.refreshShowcasesQuietly();
  },
  handleMoveCategory = async function handleMoveCategory(
    context: ShowcaseCategoryContext,
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ): Promise<void> {
    const ids = context.nodesRef.current.map((entry) => entry.id),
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
    await handleReorder(context, undefined, ids);
  },
  renameShowcaseNode = async function renameShowcaseNode(
    context: ShowcaseCategoryContext,
    target: DomainTypes.ShowcaseNode,
    trimmed: string,
  ): Promise<void> {
    const { node } = await updateNode(target.id, { name: trimmed });

    context.replaceServerNode(node);
    context.setActionError("");
    if (target.node_type !== "category") {
      return;
    }
    // The rename is already committed; a lagging pool must not read as one.
    await context.refreshCategoryPool();
    void context.refreshShowcasesQuietly();
  },
  // The dialog owns the error line for a failed rename; adding a banner or
  // Toast here would show the same message twice.
  submitNameDialog = async function submitNameDialog(
    context: ShowcaseCategoryContext,
    trimmed: string,
  ): Promise<void> {
    if (!context.nameDialog) {
      return;
    }
    if (context.nameDialog.kind === "add-category") {
      await handleAddCategory(context, trimmed);
      return;
    }
    const target = findNodeById(
      context.nodesRef.current,
      context.nameDialog.node.id,
    );
    if (!target || trimmed === target.name) {
      return;
    }
    await renameShowcaseNode(context, target, trimmed);
  },
  createShowcaseCategoryActions = function createShowcaseCategoryActions(
    context: ShowcaseCategoryContext,
  ): ShowcaseCategoryActions {
    return {
      handleAddCategory: async (name): Promise<void> =>
        handleAddCategory(context, name),
      handleMoveCategory: async (node, direction): Promise<void> =>
        handleMoveCategory(context, node, direction),
      handleReorder: async (parentId, orderedIds): Promise<void> =>
        handleReorder(context, parentId, orderedIds),
      submitNameDialog: async (trimmed): Promise<void> =>
        submitNameDialog(context, trimmed),
    };
  };

export default createShowcaseCategoryActions;
