import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  deleteCategory,
  getCategories,
  getShowcaseTree,
  reorderNodes,
} from "./api";
import { errorText, findNodeById } from "./showcaseScreen";
import {
  appendChildren,
  reorderNodeTree,
  updateNodeTree,
} from "./showcaseTree";
import type { ToastHandle } from "../types/ui";
import type { Category, ShowcaseNode } from "../types/domain";

interface UseShowcaseTreeOptions {
  showcaseId: number;
  refreshShowcases?: () => Promise<void>;
  toastHost: RefObject<ToastHandle | null> | undefined;
}

// The tree the canvas renders, plus the writes every action shares: one place
// Reports a failure to the banner and the toast, one place patches a server
// Node into the tree, and one place puts a created batch after its anchor.
export const useShowcaseTree = function useShowcaseTree({
  showcaseId,
  refreshShowcases,
  toastHost,
}: UseShowcaseTreeOptions) {
  const [nodes, setNodes] = useState<ShowcaseNode[]>([]),
    nodesRef = useRef(nodes);
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);
  {
    const [categories, setCategories] = useState<Category[]>([]),
      [loading, setLoading] = useState(true),
      [loadError, setLoadError] = useState(""),
      // Bumping this re-runs the load effect: the failed-load card's Try again
      // Pill asks for the same fetch again instead of a page reload.
      [loadAttempt, setLoadAttempt] = useState(0),
      [actionError, setActionError] = useState(""),
      [announcement, setAnnouncement] = useState(""),
      loadKey = `${showcaseId}:${loadAttempt}`,
      [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>(
        undefined,
      );
    if (preparedLoadKey !== loadKey) {
      setPreparedLoadKey(loadKey);
      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        setNodes([]);
        setLoading(false);
      } else {
        setLoading(true);
        setLoadError("");
      }
    }

    useEffect(() => {
      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        return;
      }

      let active = true;
      void Promise.all([getShowcaseTree(showcaseId), getCategories()])
        .then(([tree, pool]) => {
          if (!active) {
            return;
          }

          setNodes(tree.nodes);
          setCategories(pool.categories);
          setActionError("");
        })
        .catch((error: unknown) => {
          if (active) {
            setLoadError(errorText(error, "Could not load the showcase."));
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });

      return () => {
        active = false;
      };
    }, [loadAttempt, showcaseId]);

    let reportActionError = function reportActionError(
        error: unknown,
        fallback: string,
      ) {
        const message = errorText(error, fallback);
        setActionError(message);
        toastHost?.current?.show(message, "danger");
      },
      replaceServerNode = function replaceServerNode(updated: ShowcaseNode) {
        if (!updated.id) {
          return;
        }

        setNodes((current) =>
          updateNodeTree(current, updated.id, (node: ShowcaseNode) => ({
            ...node,
            ...updated,
            children: node.children,
          })),
        );
      },
      // Put freshly created nodes immediately after the item the menu named, or at
      // The end of the parent. The server appends on create, so an insert-after is
      // A follow-up reorder of the whole sibling list.
      placeCreated = async function placeCreated(
        parentId: number | undefined,
        afterId: number | undefined,
        created: ShowcaseNode[],
      ) {
        if (created.length === 0) {
          return;
        }

        const createdIds = created.map((node) => node.id);
        let parent, siblings, existingIds, anchor, insertAt, desired;
        if (parentId == undefined) {
          parent = undefined;
        } else {
          parent = findNodeById(nodesRef.current, parentId);
        }

        if (parentId == undefined) {
          siblings = nodesRef.current;
        } else {
          siblings = parent?.children ?? [];
        }

        existingIds = siblings
          .map((node) => node.id)
          .filter((nodeId) => !createdIds.includes(nodeId));
        if (afterId == undefined) {
          anchor = -1;
        } else {
          anchor = existingIds.indexOf(afterId);
        }

        if (anchor < 0) {
          insertAt = existingIds.length;
        } else {
          insertAt = anchor + 1;
        }

        desired = [
          ...existingIds.slice(0, insertAt),
          ...createdIds,
          ...existingIds.slice(insertAt),
        ];

        if (afterId != undefined) {
          try {
            await reorderNodes(showcaseId, parentId, desired);
          } catch (error) {
            reportActionError(error, "Could not place the new item.");

            // The server created the nodes but kept them at the end. Refetch so
            // The canvas never claims an order the server did not accept.
            try {
              const tree = await getShowcaseTree(showcaseId);
              setNodes(tree.nodes);
            } catch {
              // The action error is already on screen.
            }
            return;
          }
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
        refreshShowcases?.().catch(() => {});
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
        category: Category,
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
      nodesRef,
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

export type ShowcaseTree = ReturnType<typeof useShowcaseTree>;
