import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface UseShowcaseTreeOptions {
  showcaseId: number;
  refreshShowcases?: () => Promise<void>;
  toastHost: RefObject<UiTypes.ToastHandle | null> | undefined;
}

const { appendChildren, reorderNodeTree, updateNodeTree } = showcaseTreeModule,
  { deleteCategory, getCategories, getShowcaseTree, reorderNodes } = apiModule,
  { errorText, findNodeById } = showcaseScreenModule,
  prepareLoadState = function prepareLoadState({
    loadKey,
    preparedLoadKey,
    setLoadError,
    setLoading,
    setNodes,
    setPreparedLoadKey,
    showcaseId,
  }: {
    loadKey: string;
    preparedLoadKey: string | undefined;
    setLoadError: Dispatch<SetStateAction<string>>;
    setLoading: Dispatch<SetStateAction<boolean>>;
    setNodes: Dispatch<SetStateAction<DomainTypes.ShowcaseNode[]>>;
    setPreparedLoadKey: Dispatch<SetStateAction<string | undefined>>;
    showcaseId: number;
  }) {
    if (preparedLoadKey === loadKey) {
      return;
    }

    setPreparedLoadKey(loadKey);
    if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
      setNodes([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
  },
  findParent = function findParent(
    nodes: DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (parentId == undefined) {
      return;
    }
    return findNodeById(nodes, parentId);
  },
  siblingsOf = function siblingsOf(
    nodes: DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
    parent: DomainTypes.ShowcaseNode | undefined,
  ): DomainTypes.ShowcaseNode[] {
    if (parentId == undefined) {
      return nodes;
    }
    return parent?.children ?? [];
  },
  insertionPoint = function insertionPoint(
    existingIds: number[],
    afterId: number | undefined,
  ): number {
    if (afterId == undefined) {
      return existingIds.length;
    }
    const anchor = existingIds.indexOf(afterId);
    if (anchor === -1) {
      return existingIds.length;
    }
    return anchor + 1;
  },
  // Put freshly created nodes immediately after the item the menu named, or at
  // The end of the parent. The server appends on create, so an insert-after is
  // A follow-up reorder of the whole sibling list.
  placedIds = function placedIds({
    afterId,
    createdIds,
    nodes,
    parentId,
  }: {
    afterId: number | undefined;
    createdIds: number[];
    nodes: DomainTypes.ShowcaseNode[];
    parentId: number | undefined;
  }): number[] {
    const parent = findParent(nodes, parentId),
      siblings = siblingsOf(nodes, parentId, parent),
      existingIds = siblings
        .map((node) => node.id)
        .filter((nodeId) => !createdIds.includes(nodeId)),
      insertAt = insertionPoint(existingIds, afterId);

    return [
      ...existingIds.slice(0, insertAt),
      ...createdIds,
      ...existingIds.slice(insertAt),
    ];
  },
  // The tree the canvas renders, plus the writes every action shares: one place
  // Reports a failure to the banner and the toast, one place patches a server
  // Node into the tree, and one place puts a created batch after its anchor.
  useShowcaseTree = function useShowcaseTree({
    showcaseId,
    refreshShowcases,
    toastHost,
  }: UseShowcaseTreeOptions) {
    const [nodes, setNodes] = useState<DomainTypes.ShowcaseNode[]>([]),
      nodesReference = useRef(nodes),
      [categories, setCategories] = useState<DomainTypes.Category[]>([]),
      [loading, setLoading] = useState(true),
      [loadError, setLoadError] = useState(""),
      // Bumping this re-runs the load effect: the failed-load card's Try again
      // Pill asks for the same fetch again instead of a page reload.
      [loadAttempt, setLoadAttempt] = useState(0),
      [actionError, setActionError] = useState(""),
      [announcement, setAnnouncement] = useState(""),
      [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>(),
      loadKey = `${showcaseId}:${loadAttempt}`;

    useEffect(() => {
      nodesReference.current = nodes;
    }, [nodes]);

    prepareLoadState({
      loadKey,
      preparedLoadKey,
      setLoadError,
      setLoading,
      setNodes,
      setPreparedLoadKey,
      showcaseId,
    });

    useEffect(() => {
      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        return;
      }

      let isActive = true;
      void Promise.all([getShowcaseTree(showcaseId), getCategories()])
        .then(([tree, pool]) => {
          if (!isActive) {
            return;
          }

          setNodes(tree.nodes);
          setCategories(pool.categories);
          setActionError("");
        })
        .catch((error: unknown) => {
          if (isActive) {
            setLoadError(errorText(error, "Could not load the showcase."));
          }
        })
        .finally(() => {
          if (isActive) {
            setLoading(false);
          }
        });

      return () => {
        isActive = false;
      };
    }, [loadAttempt, showcaseId]);

    {
      const reportActionError = function reportActionError(
          error: unknown,
          fallback: string,
        ) {
          const message = errorText(error, fallback);
          setActionError(message);
          toastHost?.current?.show(message, "danger");
        },
        replaceServerNode = function replaceServerNode(
          updated: DomainTypes.ShowcaseNode,
        ) {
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
        handlePlaceFailure = async function handlePlaceFailure(error: unknown) {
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
          desired: number[],
        ): Promise<boolean> {
          if (afterId == undefined) {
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
          created: DomainTypes.ShowcaseNode[],
        ) {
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
            let next;
            if (parentId == undefined) {
              next = current;
            } else {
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
        refreshCategoryPool = async function refreshCategoryPool() {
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
        ) {
          await deleteCategory(category.id);
          setCategories((current) =>
            current.filter((entry) => entry.id !== category.id),
          );
        };

      return {
        actionError,
        announcement,
        categories,
        handleDeleteSuggestion,
        loadAttempt,
        loadError,
        loading,
        nodes,
        nodesRef: nodesReference,
        placeCreated,
        refreshCategoryPool,
        replaceServerNode,
        reportActionError,
        setActionError,
        setAnnouncement,
        setLoadAttempt,
        setNodes,
      };
    }
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type ShowcaseTree = ReturnType<typeof useShowcaseTree>;

export default useShowcaseTree;
