/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The use-showcase-tree-actions module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type DomainTypes from "../types/domain";
import type ShowcaseTreeActionTypes from "./use-showcase-tree-actions-types";
import apiModule from "./api";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";
import showcaseTreePlacementModule from "./showcase-tree-placement";

type ShowcaseTreeActionsContext =
  ShowcaseTreeActionTypes["ShowcaseTreeActionsContext"];
type ShowcaseTreeActions = ShowcaseTreeActionTypes["ShowcaseTreeActions"];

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

const {
    appendChildren: appendChildrenSolid,
    /* jscpd:ignore-end */
    reorderNodeTree: reorderNodeTreeSolid,
    updateNodeTree: updateNodeTreeSolid,
  } = showcaseTreeModule,
  {
    deleteCategory: deleteCategorySolid,
    getCategories: getCategoriesSolid,
    getShowcaseTree: getShowcaseTreeSolid,
    reorderNodes: reorderNodesSolid,
  } = apiModule,
  { errorText: errorTextSolid } = showcaseScreenModule,
  { placedIds: placedIdsSolid } = showcaseTreePlacementModule,
  reportTreeErrorSolid = function reportTreeErrorSolid(
    contextSolid: ShowcaseTreeActionsContext,
    errorSolid: unknown,
    fallbackSolid: string,
  ): void {
    const messageSolid = errorTextSolid(errorSolid, fallbackSolid);
    contextSolid.setActionError(messageSolid);
    contextSolid.toastHost?.show(messageSolid, "danger");
  },
  mergeServerNodeSolid = function mergeServerNodeSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
    updatedSolid: DomainTypes.ShowcaseNode,
  ): DomainTypes.ShowcaseNode {
    const returnValueSolid = {
      ...nodeSolid,
      ...updatedSolid,
      children: nodeSolid.children,
    };
    return returnValueSolid;
  },
  replaceNodeInTreeSolid = function replaceNodeInTreeSolid(
    currentSolid: readonly DomainTypes.ShowcaseNode[],
    updatedSolid: DomainTypes.ShowcaseNode,
  ): readonly DomainTypes.ShowcaseNode[] {
    const returnValueSolid = updateNodeTreeSolid(
      currentSolid,
      updatedSolid.id,
      (nodeSolid) => mergeServerNodeSolid(nodeSolid, updatedSolid),
    );
    return returnValueSolid;
  },
  replaceTreeServerNodeSolid = function replaceTreeServerNodeSolid(
    contextSolid: ShowcaseTreeActionsContext,
    updatedSolid: DomainTypes.ShowcaseNode,
  ): void {
    if (!updatedSolid.id) {
      return;
    }
    contextSolid.setNodes((currentSolid) =>
      replaceNodeInTreeSolid(currentSolid, updatedSolid),
    );
  },
  handlePlaceFailureSolid = async function handlePlaceFailureSolid(
    contextSolid: ShowcaseTreeActionsContext,
    errorSolid: unknown,
  ): Promise<void> {
    reportTreeErrorSolid(
      contextSolid,
      errorSolid,
      "Could not place the new item.",
    );

    // The server created the nodes but kept them at the end. Refetch so
    // The canvas never claims an order the server did not accept.
    try {
      const treeSolid = await getShowcaseTreeSolid(contextSolid.showcaseId);
      contextSolid.setNodes(treeSolid.nodes);
    } catch {
      // The action error is already on screen.
    }
  },
  doesReorderForPlacementSolid = async function doesReorderForPlacementSolid(
    contextSolid: ShowcaseTreeActionsContext,
    placementSolid: PlacementReorder,
  ): Promise<boolean> {
    if (placementSolid.afterId === undefined) {
      return true;
    }

    try {
      await reorderNodesSolid(
        contextSolid.showcaseId,
        placementSolid.parentId,
        placementSolid.desired,
      );
    } catch (error) {
      await handlePlaceFailureSolid(contextSolid, error);
      return false;
    }
    return true;
  },
  refreshPlacedShowcasesSolid = async function refreshPlacedShowcasesSolid(
    contextSolid: ShowcaseTreeActionsContext,
  ): Promise<void> {
    if (!contextSolid.refreshShowcases) {
      return;
    }

    try {
      await contextSolid.refreshShowcases();
    } catch {
      // The write is already committed; a lagging refresh is best-effort.
    }
  },
  computePlacedOrderSolid = function computePlacedOrderSolid(
    contextSolid: ShowcaseTreeActionsContext,
    inputSolid: PlaceCreatedInput,
  ): readonly number[] {
    return placedIdsSolid({
      afterId: inputSolid.afterId,
      createdIds: inputSolid.created.map((nodeSolid) => nodeSolid.id),
      nodes: contextSolid.nodesReference.current,
      parentId: inputSolid.parentId,
    });
  },
  addCreatedNodesSolid = function addCreatedNodesSolid(
    currentSolid: readonly DomainTypes.ShowcaseNode[],
    inputSolid: PlaceCreatedInput,
    desiredSolid: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    let nextSolid = currentSolid;
    if (inputSolid.parentId !== undefined) {
      nextSolid = appendChildrenSolid(
        currentSolid,
        inputSolid.parentId,
        inputSolid.created,
      );
    }
    if (nextSolid === currentSolid) {
      // The parent vanished during the request; fall back to the root.
      nextSolid = [...currentSolid, ...inputSolid.created];
    }
    return reorderNodeTreeSolid(nextSolid, inputSolid.parentId, desiredSolid);
  },
  doesReorderPlacedNodesSolid = async function doesReorderPlacedNodesSolid(
    contextSolid: ShowcaseTreeActionsContext,
    inputSolid: PlaceCreatedInput,
    desiredSolid: readonly number[],
  ): Promise<boolean> {
    return doesReorderForPlacementSolid(contextSolid, {
      afterId: inputSolid.afterId,
      desired: desiredSolid,
      parentId: inputSolid.parentId,
    });
  },
  placeCreatedSolid = async function placeCreatedSolid(
    contextSolid: ShowcaseTreeActionsContext,
    inputSolid: PlaceCreatedInput,
  ): Promise<void> {
    if (inputSolid.created.length === 0) {
      return;
    }
    const desiredSolid = computePlacedOrderSolid(contextSolid, inputSolid);
    if (
      !(await doesReorderPlacedNodesSolid(
        contextSolid,
        inputSolid,
        desiredSolid,
      ))
    ) {
      return;
    }
    contextSolid.setNodes((currentSolid) =>
      addCreatedNodesSolid(currentSolid, inputSolid, desiredSolid),
    );
    void refreshPlacedShowcasesSolid(contextSolid);
  },
  // The write is already committed; a lagging pool must not read as a failure.
  refreshCategoryPoolSolid = async function refreshCategoryPoolSolid(
    contextSolid: ShowcaseTreeActionsContext,
  ): Promise<void> {
    try {
      const poolSolid = await getCategoriesSolid();
      contextSolid.setCategories(poolSolid.categories);
    } catch {
      // The canvas keeps its current suggestions.
    }
  },
  // An unused pool label can be deleted straight from the suggestion list; the
  // Dialog keeps itself open and the row disappears once the write lands.
  deleteTreeSuggestionSolid = async function deleteTreeSuggestionSolid(
    contextSolid: ShowcaseTreeActionsContext,
    categorySolid: DomainTypes.Category,
  ): Promise<void> {
    await deleteCategorySolid(categorySolid.id);
    contextSolid.setCategories((currentSolid) =>
      currentSolid.filter((entrySolid) => entrySolid.id !== categorySolid.id),
    );
  },
  createTreeActionsSolid = function createTreeActionsSolid(
    contextSolid: ShowcaseTreeActionsContext,
  ): ShowcaseTreeActions {
    return {
      handleDeleteSuggestion: async (categorySolid) =>
        deleteTreeSuggestionSolid(contextSolid, categorySolid),
      placeCreated: async (parentIdSolid, afterIdSolid, createdSolid) => {
        await placeCreatedSolid(contextSolid, {
          afterId: afterIdSolid,
          created: createdSolid,
          parentId: parentIdSolid,
        });
      },
      refreshCategoryPool: async () => refreshCategoryPoolSolid(contextSolid),
      replaceServerNode: (updatedSolid): void => {
        replaceTreeServerNodeSolid(contextSolid, updatedSolid);
      },
      reportActionError: (errorSolid, fallbackSolid): void => {
        reportTreeErrorSolid(contextSolid, errorSolid, fallbackSolid);
      },
    };
  },
  useShowcaseTreeActionsSolid = function useShowcaseTreeActionsSolid(
    contextSolid: ShowcaseTreeActionsContext,
  ): ShowcaseTreeActions {
    return createTreeActionsSolid(contextSolid);
  };

export default useShowcaseTreeActionsSolid;
