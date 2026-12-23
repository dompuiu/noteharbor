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

const { appendChildren, reorderNodeTree, updateNodeTree } = showcaseTreeModule,
  { deleteCategory, getCategories, getShowcaseTree, reorderNodes } = apiModule,
  { errorText } = showcaseScreenModule,
  { placedIds } = showcaseTreePlacementModule,
  useShowcaseTreeActions = function useShowcaseTreeActions(
    context: ShowcaseTreeActionsContext,
  ): ShowcaseTreeActions {
    const {
        nodesReference,
        refreshShowcases,
        setActionError,
        setCategories,
        setNodes,
        showcaseId,
        toastHost,
      } = context,
      reportActionError = function reportActionError(
        error: unknown,
        fallback: string,
      ): void {
        const message = errorText(error, fallback);
        setActionError(message);
        toastHost?.current?.show(message, "danger");
      },
      replaceServerNode = function replaceServerNode(
        updated: DomainTypes.ShowcaseNode,
      ): void {
        if (!updated.id) {
          return;
        }

        setNodes((current) => {
          const returnValue = updateNodeTree(
            current,
            updated.id,
            (node: DomainTypes.ShowcaseNode) => {
              const returnValue = {
                ...node,
                ...updated,
                children: node.children,
              };
              return returnValue;
            },
          );
          return returnValue;
        });
      },
      handlePlaceFailure = async function handlePlaceFailure(
        error: unknown,
      ): Promise<void> {
        reportActionError(error, "Could not place the new item.");

        // The server created the nodes but kept them at the end. Refetch so
        // The canvas never claims an order the server did not accept.
        try {
          const tree = await getShowcaseTree(showcaseId);
          setNodes(tree.nodes);
        } catch {
          // The action error is already on screen.
        }
      },
      doesReorderForPlacement = async function doesReorderForPlacement(
        parentId: number | undefined,
        afterId: number | undefined,
        desired: readonly number[],
      ): Promise<boolean> {
        if (afterId === undefined) {
          return true;
        }

        try {
          await reorderNodes(showcaseId, parentId, desired);
        } catch (error) {
          await handlePlaceFailure(error);
          return false;
        }
        return true;
      },
      refreshPlacedShowcases =
        async function refreshPlacedShowcases(): Promise<void> {
          if (!refreshShowcases) {
            return;
          }

          try {
            await refreshShowcases();
          } catch {
            // The write is already committed; a lagging refresh is best-effort.
          }
        },
      placeCreated = async function placeCreated(
        parentId: number | undefined,
        afterId: number | undefined,
        created: readonly DomainTypes.ShowcaseNode[],
      ): Promise<void> {
        if (created.length === 0) {
          return;
        }

        const createdIds = created.map((node) => node.id),
          desired = placedIds({
            afterId,
            createdIds,
            nodes: nodesReference.current,
            parentId,
          });

        if (!(await doesReorderForPlacement(parentId, afterId, desired))) {
          return;
        }

        setNodes((current) => {
          let next = current;
          if (parentId !== undefined) {
            next = appendChildren(current, parentId, created);
          }

          if (next === current) {
            // The parent vanished during the request; fall back to the root.
            next = [...current, ...created];
          }

          return reorderNodeTree(next, parentId, desired);
        });
        void refreshPlacedShowcases();
      },
      // The write is already committed; a lagging pool must not read as a failure.
      refreshCategoryPool =
        async function refreshCategoryPool(): Promise<void> {
          try {
            const pool = await getCategories();
            setCategories(pool.categories);
          } catch {
            // The canvas keeps its current suggestions.
          }
        },
      // An unused pool label can be deleted straight from the suggestion list; the
      // Dialog keeps itself open and the row disappears once the write lands.
      handleDeleteSuggestion = async function handleDeleteSuggestion(
        category: DomainTypes.Category,
      ): Promise<void> {
        await deleteCategory(category.id);
        setCategories((current) =>
          current.filter((entry) => entry.id !== category.id),
        );
      };

    return {
      handleDeleteSuggestion,
      placeCreated,
      refreshCategoryPool,
      replaceServerNode,
      reportActionError,
    };
  };

export default useShowcaseTreeActions;
