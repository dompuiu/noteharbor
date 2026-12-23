import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface UseShowcaseTreeOptions {
  readonly showcaseId: number;
  readonly refreshShowcases?: () => Promise<void>;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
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
    readonly loadKey: string;
    readonly preparedLoadKey: string | undefined;
    readonly setLoadError: Dispatch<SetStateAction<string>>;
    readonly setLoading: Dispatch<SetStateAction<boolean>>;
    readonly setNodes: Dispatch<
      SetStateAction<readonly DomainTypes.ShowcaseNode[]>
    >;
    readonly setPreparedLoadKey: Dispatch<SetStateAction<string | undefined>>;
    readonly showcaseId: number;
  }): void {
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
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (parentId === undefined) {
      return undefined;
    }
    return findNodeById(nodes, parentId);
  },
  siblingsOf = function siblingsOf(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
    parent: DomainTypes.ShowcaseNode | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentId === undefined) {
      return nodes;
    }
    return parent?.children ?? [];
  },
  insertionPoint = function insertionPoint(
    existingIds: readonly number[],
    afterId: number | undefined,
  ): number {
    if (afterId === undefined) {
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
    readonly afterId: number | undefined;
    readonly createdIds: readonly number[];
    readonly nodes: readonly DomainTypes.ShowcaseNode[];
    readonly parentId: number | undefined;
  }): readonly number[] {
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
  }: UseShowcaseTreeOptions): {
    actionError: string;
    announcement: string;
    categories: readonly DomainTypes.Category[];
    handleDeleteSuggestion: (category: DomainTypes.Category) => Promise<void>;
    loadAttempt: number;
    loadError: string;
    loading: boolean;
    nodes: readonly DomainTypes.ShowcaseNode[];
    nodesRef: RefObject<readonly DomainTypes.ShowcaseNode[]>;
    placeCreated: (
      parentId: number | undefined,
      afterId: number | undefined,
      created: readonly DomainTypes.ShowcaseNode[],
    ) => Promise<void>;
    refreshCategoryPool: () => Promise<void>;
    replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
    reportActionError: (error: unknown, fallback: string) => void;
    setActionError: Dispatch<SetStateAction<string>>;
    setAnnouncement: Dispatch<SetStateAction<string>>;
    setLoadAttempt: Dispatch<SetStateAction<number>>;
    setNodes: Dispatch<SetStateAction<readonly DomainTypes.ShowcaseNode[]>>;
  } {
    const [nodes, setNodes] = useState<readonly DomainTypes.ShowcaseNode[]>([]),
      nodesReference = useRef(nodes),
      [categories, setCategories] = useState<readonly DomainTypes.Category[]>(
        [],
      ),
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

    useEffect((): (() => void) | undefined => {
      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        return undefined;
      }

      let isActive = true;
      void Promise.all([getShowcaseTree(showcaseId), getCategories()])
        .then(
          ([tree, pool]: readonly [
            ApiTypes.ShowcaseTreePayload,
            ApiTypes.CategoriesPayload,
          ]) => {
            if (!isActive) {
              return;
            }

            setNodes(tree.nodes);
            setCategories(pool.categories);
            setActionError("");
          },
        )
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

      return (): void => {
        isActive = false;
      };
    }, [loadAttempt, showcaseId]);

    {
      const reportActionError = function reportActionError(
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

export default useShowcaseTree;
