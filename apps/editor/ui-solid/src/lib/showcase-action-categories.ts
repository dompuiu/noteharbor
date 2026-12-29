/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/no-adjacent-block-comments -- The showcase-action-categories module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { Setter } from "solid-js";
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
  readonly setActionError: Setter<string>;
  /* jscpd:ignore-end */
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
  readonly showcaseId: number;
}

interface ShowcaseCategoryActions {
  readonly handleAddCategory: (nameSolid: string) => Promise<void>;
  readonly handleMoveCategory: (
    nodeSolid: DomainTypes.ShowcaseNode,
    directionSolid: number,
  ) => Promise<void>;
  readonly handleReorder: (
    parentIdSolid: number | undefined,
    orderedIdsSolid: readonly number[],
  ) => Promise<void>;
  readonly submitNameDialog: (trimmedSolid: string) => Promise<void>;
}

const {
    categoryNodeValue: categoryNodeValueSolid,
    isShowcaseNodePayload: isShowcaseNodePayloadSolid,
  } = showcaseActionHelpersModule,
  {
    createShowcaseNode: createShowcaseNodeSolid,
    reorderNodes: reorderNodesSolid,
    updateNode: updateNodeSolid,
  } = apiModule,
  { findNodeById: findNodeByIdSolid } = showcaseScreenModule,
  { reorderNodeTree: reorderNodeTreeSolid } = showcaseTreeModule,
  handleReorderSolid = async function handleReorderSolid(
    contextSolid: ShowcaseCategoryContext,
    parentIdSolid: number | undefined,
    orderedIdsSolid: readonly number[],
  ): Promise<void> {
    const previousSolid = contextSolid.nodesRef.current;

    contextSolid.setNodes((currentSolid) =>
      reorderNodeTreeSolid(currentSolid, parentIdSolid, orderedIdsSolid),
    );
    try {
      await reorderNodesSolid(
        contextSolid.showcaseId,
        parentIdSolid,
        orderedIdsSolid,
      );
      contextSolid.setActionError("");
    } catch (error) {
      contextSolid.setNodes(previousSolid);
      contextSolid.reportActionError(error, "Could not reorder the items.");
    }
  },
  findMatchingCategorySolid = function findMatchingCategorySolid(
    contextSolid: ShowcaseCategoryContext,
    trimmedSolid: string,
  ): DomainTypes.Category | undefined {
    return contextSolid.categories.find(
      (entrySolid) =>
        entrySolid.name.toLowerCase() === trimmedSolid.toLowerCase(),
    );
  },
  isCategoryAlreadyPlacedSolid = function isCategoryAlreadyPlacedSolid(
    contextSolid: ShowcaseCategoryContext,
    matchSolid: DomainTypes.Category | undefined,
    trimmedSolid: string,
  ): boolean {
    if (matchSolid) {
      return contextSolid.nodes.some(
        (entrySolid) => entrySolid.category_id === matchSolid.id,
      );
    }
    return contextSolid.nodes.some((entrySolid) => {
      const isReturnValueSolid =
        entrySolid.node_type === "category" &&
        (entrySolid.name ?? "").toLowerCase() === trimmedSolid.toLowerCase();
      return isReturnValueSolid;
    });
  },
  appendNewCategorySolid = async function appendNewCategorySolid(
    contextSolid: ShowcaseCategoryContext,
    trimmedSolid: string,
    matchSolid: DomainTypes.Category | undefined,
  ): Promise<void> {
    const valueSolid = categoryNodeValueSolid(trimmedSolid, matchSolid),
      resultSolid = await createShowcaseNodeSolid(
        contextSolid.showcaseId,
        valueSolid,
      );

    if (!isShowcaseNodePayloadSolid(resultSolid)) {
      throw new Error("The category response was not a node.");
    }
    contextSolid.setNodes((currentSolid) => [
      ...currentSolid,
      resultSolid.node,
    ]);
  },
  matchForNewCategorySolid = function matchForNewCategorySolid(
    contextSolid: ShowcaseCategoryContext,
    trimmedSolid: string,
  ): DomainTypes.Category | undefined {
    const matchSolid = findMatchingCategorySolid(contextSolid, trimmedSolid);

    if (isCategoryAlreadyPlacedSolid(contextSolid, matchSolid, trimmedSolid)) {
      throw new Error("This category is already in the showcase.");
    }
    return matchSolid;
  },
  handleAddCategorySolid = async function handleAddCategorySolid(
    contextSolid: ShowcaseCategoryContext,
    nameSolid: string,
  ): Promise<void> {
    const trimmedSolid = nameSolid.trim();

    if (!trimmedSolid) {
      throw new Error("Category name is required.");
    }
    await appendNewCategorySolid(
      contextSolid,
      trimmedSolid,
      matchForNewCategorySolid(contextSolid, trimmedSolid),
    );
    contextSolid.setActionError("");
    await contextSolid.refreshCategoryPool();
    void contextSolid.refreshShowcasesQuietly();
  },
  handleMoveCategorySolid = async function handleMoveCategorySolid(
    contextSolid: ShowcaseCategoryContext,
    nodeSolid: DomainTypes.ShowcaseNode,
    directionSolid: number,
  ): Promise<void> {
    const idsSolid = contextSolid.nodesRef.current.map(
        (entrySolid) => entrySolid.id,
      ),
      indexSolid = idsSolid.indexOf(nodeSolid.id),
      nextIndexSolid = indexSolid + directionSolid;

    if (
      indexSolid === -1 ||
      nextIndexSolid < 0 ||
      nextIndexSolid >= idsSolid.length
    ) {
      return;
    }
    {
      const currentIdSolid = idsSolid[indexSolid];
      idsSolid[indexSolid] = idsSolid[nextIndexSolid];
      idsSolid[nextIndexSolid] = currentIdSolid;
    }
    await handleReorderSolid(contextSolid, undefined, idsSolid);
  },
  renameShowcaseNodeSolid = async function renameShowcaseNodeSolid(
    contextSolid: ShowcaseCategoryContext,
    targetSolid: DomainTypes.ShowcaseNode,
    trimmedSolid: string,
  ): Promise<void> {
    const { node: nodeSolid } = await updateNodeSolid(targetSolid.id, {
      name: trimmedSolid,
    });

    contextSolid.replaceServerNode(nodeSolid);
    contextSolid.setActionError("");
    if (targetSolid.node_type !== "category") {
      return;
    }
    // The rename is already committed; a lagging pool must not read as one.
    await contextSolid.refreshCategoryPool();
    void contextSolid.refreshShowcasesQuietly();
  },
  // The dialog owns the error line for a failed rename; adding a banner or
  // Toast here would show the same message twice.
  submitNameDialogSolid = async function submitNameDialogSolid(
    contextSolid: ShowcaseCategoryContext,
    trimmedSolid: string,
  ): Promise<void> {
    if (!contextSolid.nameDialog) {
      return;
    }
    if (contextSolid.nameDialog.kind === "add-category") {
      await handleAddCategorySolid(contextSolid, trimmedSolid);
      return;
    }
    const targetSolid = findNodeByIdSolid(
      contextSolid.nodesRef.current,
      contextSolid.nameDialog.node.id,
    );
    if (!targetSolid || trimmedSolid === targetSolid.name) {
      return;
    }
    await renameShowcaseNodeSolid(contextSolid, targetSolid, trimmedSolid);
  },
  createShowcaseCategoryActionsSolid =
    function createShowcaseCategoryActionsSolid(
      contextSolid: ShowcaseCategoryContext,
    ): ShowcaseCategoryActions {
      return {
        handleAddCategory: async (nameSolid): Promise<void> =>
          handleAddCategorySolid(contextSolid, nameSolid),
        handleMoveCategory: async (nodeSolid, directionSolid): Promise<void> =>
          handleMoveCategorySolid(contextSolid, nodeSolid, directionSolid),
        handleReorder: async (parentIdSolid, orderedIdsSolid): Promise<void> =>
          handleReorderSolid(contextSolid, parentIdSolid, orderedIdsSolid),
        submitNameDialog: async (trimmedSolid): Promise<void> =>
          submitNameDialogSolid(contextSolid, trimmedSolid),
      };
    };

export default createShowcaseCategoryActionsSolid;
