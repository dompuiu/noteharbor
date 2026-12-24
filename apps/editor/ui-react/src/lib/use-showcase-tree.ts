import type { Dispatch, RefObject, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import showcaseTreeData from "./use-showcase-tree-data";
import useShowcaseTreeActions from "./use-showcase-tree-actions";

interface UseShowcaseTreeOptions {
  readonly showcaseId: number;
  readonly refreshShowcases?: () => Promise<void>;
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

interface ShowcaseTreeActionContext {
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

interface ShowcaseTreeStateFields {
  readonly actionError: string;
  readonly announcement: string;
  readonly categories: readonly DomainTypes.Category[];
  readonly loadAttempt: number;
  readonly loadError: string;
  readonly loading: boolean;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly nodesRef: RefObject<readonly DomainTypes.ShowcaseNode[]>;
}

interface ShowcaseTreeSetterFields {
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setAnnouncement: Dispatch<SetStateAction<string>>;
  readonly setLoadAttempt: Dispatch<SetStateAction<number>>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
}

interface UseShowcaseTreeResult
  extends
    ShowcaseTreeActions,
    ShowcaseTreeStateFields,
    ShowcaseTreeSetterFields {}

const {
    useShowcaseTreeContentState,
    useShowcaseTreeLifecycle,
    useShowcaseTreeLoadStatus,
    useShowcaseTreeMessageState,
  } = showcaseTreeData,
  treeActionContext = function treeActionContext(
    parts: Readonly<ShowcaseTreeParts>,
  ): ShowcaseTreeActionContext {
    return {
      nodesReference: parts.content.nodesReference,
      refreshShowcases: parts.options.refreshShowcases,
      setActionError: parts.messages.setActionError,
      setCategories: parts.content.setCategories,
      setNodes: parts.content.setNodes,
      showcaseId: parts.options.showcaseId,
      toastHost: parts.options.toastHost,
    };
  },
  useShowcaseTreeActionBridge = function useShowcaseTreeActionBridge(
    parts: Readonly<ShowcaseTreeParts>,
  ): ShowcaseTreeActions {
    return useShowcaseTreeActions(treeActionContext(parts));
  },
  buildTreeState = function buildTreeState(
    parts: Readonly<ShowcaseTreeParts>,
  ): ShowcaseTreeStateFields {
    return {
      actionError: parts.messages.actionError,
      announcement: parts.messages.announcement,
      categories: parts.content.categories,
      loadAttempt: parts.status.loadAttempt,
      loadError: parts.status.loadError,
      loading: parts.status.loading,
      nodes: parts.content.nodes,
      nodesRef: parts.content.nodesReference,
    };
  },
  buildTreeSetters = function buildTreeSetters(
    parts: Readonly<ShowcaseTreeParts>,
  ): ShowcaseTreeSetterFields {
    return {
      setActionError: parts.messages.setActionError,
      setAnnouncement: parts.messages.setAnnouncement,
      setLoadAttempt: parts.status.setLoadAttempt,
      setNodes: parts.content.setNodes,
    };
  },
  buildTreeResult = function buildTreeResult(
    actions: Readonly<ShowcaseTreeActions>,
    parts: Readonly<ShowcaseTreeParts>,
  ): UseShowcaseTreeResult {
    return {
      ...buildTreeState(parts),
      ...actions,
      ...buildTreeSetters(parts),
    };
  },
  useShowcaseTree = function useShowcaseTree(
    options: Readonly<UseShowcaseTreeOptions>,
  ): UseShowcaseTreeResult {
    const content = useShowcaseTreeContentState(),
      status = useShowcaseTreeLoadStatus(options.showcaseId),
      messages = useShowcaseTreeMessageState(),
      parts = { content, messages, options, status };

    useShowcaseTreeLifecycle(parts);
    {
      const actions = useShowcaseTreeActionBridge(parts);
      return buildTreeResult(actions, parts);
    }
  };

type ShowcaseTreeContentState = ReturnType<typeof useShowcaseTreeContentState>;

type ShowcaseTreeLoadStatus = ReturnType<typeof useShowcaseTreeLoadStatus>;

type ShowcaseTreeMessageState = ReturnType<typeof useShowcaseTreeMessageState>;

interface ShowcaseTreeParts {
  readonly content: ShowcaseTreeContentState;
  readonly messages: ShowcaseTreeMessageState;
  readonly options: Readonly<UseShowcaseTreeOptions>;
  readonly status: ShowcaseTreeLoadStatus;
}

export default useShowcaseTree;
