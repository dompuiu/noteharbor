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
import useShowcaseTreeActions from "./use-showcase-tree-actions";

interface UseShowcaseTreeOptions {
  readonly showcaseId: number;
  readonly refreshShowcases?: () => Promise<void>;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

const { getCategories, getShowcaseTree } = apiModule,
  { errorText } = showcaseScreenModule,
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
      const {
        handleDeleteSuggestion,
        placeCreated,
        refreshCategoryPool,
        replaceServerNode,
        reportActionError,
      } = useShowcaseTreeActions({
        nodesReference,
        refreshShowcases,
        setActionError,
        setCategories,
        setNodes,
        showcaseId,
        toastHost,
      });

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

export default useShowcaseTree;
