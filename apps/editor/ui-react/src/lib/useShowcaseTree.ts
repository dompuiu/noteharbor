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
  toastHost: RefObject<ToastHandle | null> | null;
}

// The tree the canvas renders, plus the writes every action shares: one place
// reports a failure to the banner and the toast, one place patches a server
// node into the tree, and one place puts a created batch after its anchor.
export function useShowcaseTree({
  showcaseId,
  refreshShowcases,
  toastHost,
}: UseShowcaseTreeOptions) {
  const [nodes, setNodes] = useState<ShowcaseNode[]>([]);
  const nodesRef = useRef(nodes);
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // Bumping this re-runs the load effect: the failed-load card's Try again
  // pill asks for the same fetch again instead of a page reload.
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [actionError, setActionError] = useState("");
  const [announcement, setAnnouncement] = useState("");

  const loadKey = `${showcaseId}:${loadAttempt}`;
  const [preparedLoadKey, setPreparedLoadKey] = useState<string | null>(null);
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
      return undefined;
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

  function reportActionError(error: unknown, fallback: string) {
    const message = errorText(error, fallback);
    setActionError(message);
    toastHost?.current?.show(message, "danger");
  }

  function replaceServerNode(updated: ShowcaseNode) {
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
  }

  // Put freshly created nodes immediately after the item the menu named, or at
  // the end of the parent. The server appends on create, so an insert-after is
  // a follow-up reorder of the whole sibling list.
  async function placeCreated(
    parentId: number | null,
    afterId: number | null,
    created: ShowcaseNode[],
  ) {
    if (!created.length) {
      return;
    }

    const createdIds = created.map((node) => node.id);
    const parent =
      parentId == null ? null : findNodeById(nodesRef.current, parentId);
    const siblings =
      parentId == null ? nodesRef.current : (parent?.children ?? []);
    const existingIds = siblings
      .map((node) => node.id)
      .filter((nodeId) => !createdIds.includes(nodeId));
    const anchor = afterId == null ? -1 : existingIds.indexOf(afterId);
    const insertAt = anchor < 0 ? existingIds.length : anchor + 1;
    const desired = [
      ...existingIds.slice(0, insertAt),
      ...createdIds,
      ...existingIds.slice(insertAt),
    ];

    if (afterId != null) {
      try {
        await reorderNodes(showcaseId, parentId, desired);
      } catch (error) {
        reportActionError(error, "Could not place the new item.");

        // The server created the nodes but kept them at the end. Refetch so
        // the canvas never claims an order the server did not accept.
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
      let next =
        parentId == null ? current : appendChildren(current, parentId, created);

      if (next === current) {
        // The parent vanished during the request; fall back to the root.
        next = [...current, ...created];
      }

      return reorderNodeTree(next, parentId, desired);
    });
    refreshShowcases?.().catch(() => {});
  }

  // The write is already committed; a lagging pool must not read as a failure.
  async function refreshCategoryPool() {
    try {
      const pool = await getCategories();
      setCategories(pool.categories);
    } catch {
      // The canvas keeps its current suggestions.
    }
  }

  // An unused pool label can be deleted straight from the suggestion list; the
  // dialog keeps itself open and the row disappears once the write lands.
  async function handleDeleteSuggestion(category: Category) {
    await deleteCategory(category.id);
    setCategories((current) =>
      current.filter((entry) => entry.id !== category.id),
    );
  }

  return {
    nodes,
    setNodes,
    nodesRef,
    categories,
    loading,
    loadError,
    loadAttempt,
    setLoadAttempt,
    actionError,
    setActionError,
    announcement,
    setAnnouncement,
    reportActionError,
    replaceServerNode,
    placeCreated,
    refreshCategoryPool,
    handleDeleteSuggestion,
  };
}

export type ShowcaseTree = ReturnType<typeof useShowcaseTree>;
