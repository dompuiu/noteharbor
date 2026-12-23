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

const createShowcaseCategoryActions = function createShowcaseCategoryActions(
  context: ShowcaseCategoryContext,
): {
  handleAddCategory: (name: string) => Promise<void>;
  handleMoveCategory: (
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ) => Promise<void>;
  handleReorder: (
    parentId: number | undefined,
    orderedIds: readonly number[],
  ) => Promise<void>;
  submitNameDialog: (trimmed: string) => Promise<void>;
} {
  const {
      categories,
      nameDialog,
      nodes,
      nodesRef,
      refreshCategoryPool,
      refreshShowcasesQuietly,
      replaceServerNode,
      reportActionError,
      setActionError,
      setNodes,
      showcaseId,
    } = context,
    { categoryNodeValue, isShowcaseNodePayload } = showcaseActionHelpersModule,
    { createShowcaseNode, reorderNodes, updateNode } = apiModule,
    { findNodeById } = showcaseScreenModule,
    { reorderNodeTree } = showcaseTreeModule,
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
    };

  return {
    handleAddCategory,
    handleMoveCategory,
    handleReorder,
    submitNameDialog,
  };
};

export default createShowcaseCategoryActions;
