"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import showcaseScreenModule from "./showcase-screen";

interface TreeScopeOptions {
  readonly showcaseId: number;
}

interface PrepareLoadStateOptions {
  readonly loadKey: string;
  readonly preparedLoadKey: string | undefined;
  readonly setLoadError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
  readonly setPreparedLoadKey: Dispatch<SetStateAction<string | undefined>>;
  readonly showcaseId: number;
}

interface ShowcaseTreeContentState {
  readonly categories: readonly DomainTypes.Category[];
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly nodesReference: LockedReferenceObject<
    readonly DomainTypes.ShowcaseNode[]
  >;
  readonly setCategories: Dispatch<
    SetStateAction<readonly DomainTypes.Category[]>
  >;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
}

interface ShowcaseTreeLoadStatus {
  readonly loadAttempt: number;
  readonly loadError: string;
  readonly loadKey: string;
  readonly loading: boolean;
  readonly preparedLoadKey: string | undefined;
  readonly setLoadAttempt: Dispatch<SetStateAction<number>>;
  readonly setLoadError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setPreparedLoadKey: Dispatch<SetStateAction<string | undefined>>;
}

interface ShowcaseTreeMessageState {
  readonly actionError: string;
  readonly announcement: string;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setAnnouncement: Dispatch<SetStateAction<string>>;
}

interface ShowcaseTreeLoadCallbacks {
  readonly onError: (error: unknown) => void;
  readonly onLoaded: (
    tree: ApiTypes.ShowcaseTreePayload,
    pool: ApiTypes.CategoriesPayload,
  ) => void;
  readonly onSettled: () => void;
}

interface ShowcaseTreeLifecycleParts {
  readonly content: ShowcaseTreeContentState;
  readonly messages: ShowcaseTreeMessageState;
  readonly options: TreeScopeOptions;
  readonly status: ShowcaseTreeLoadStatus;
}

interface UseShowcaseTreeLoadEffectOptions {
  readonly content: ShowcaseTreeContentState;
  readonly messages: ShowcaseTreeMessageState;
  readonly showcaseId: number;
  readonly status: ShowcaseTreeLoadStatus;
}

const { getCategories, getShowcaseTree } = apiModule,
  { errorText } = showcaseScreenModule,
  isValidShowcaseId = function isValidShowcaseId(showcaseId: number): boolean {
    return Number.isInteger(showcaseId) && showcaseId > 0;
  },
  prepareLoadState = function prepareLoadState(
    properties: Readonly<PrepareLoadStateOptions>,
  ): void {
    if (properties.preparedLoadKey === properties.loadKey) {
      return;
    }
    properties.setPreparedLoadKey(properties.loadKey);
    if (!isValidShowcaseId(properties.showcaseId)) {
      properties.setNodes([]);
      properties.setLoading(false);
      return;
    }
    properties.setLoading(true);
    properties.setLoadError("");
  },
  notifyTreeLoad = function notifyTreeLoad(
    isActive: () => boolean,
    callback: () => void,
  ): void {
    if (isActive()) {
      callback();
    }
  },
  fetchShowcaseTree = async function fetchShowcaseTree(
    showcaseId: number,
    callbacks: Readonly<ShowcaseTreeLoadCallbacks>,
    isActive: () => boolean,
  ): Promise<void> {
    try {
      const [tree, pool] = await Promise.all([
        getShowcaseTree(showcaseId),
        getCategories(),
      ]);
      notifyTreeLoad(isActive, () => {
        callbacks.onLoaded(tree, pool);
      });
    } catch (error: unknown) {
      notifyTreeLoad(isActive, () => {
        callbacks.onError(error);
      });
    }
    notifyTreeLoad(isActive, callbacks.onSettled);
  },
  subscribeShowcaseTree = function subscribeShowcaseTree(
    showcaseId: number,
    callbacks: Readonly<ShowcaseTreeLoadCallbacks>,
  ): () => void {
    if (!isValidShowcaseId(showcaseId)) {
      return (): void => undefined;
    }
    let isActive = true;
    void fetchShowcaseTree(showcaseId, callbacks, () => isActive);
    return (): void => {
      isActive = false;
    };
  },
  createTreeLoadCallbacks = function createTreeLoadCallbacks(
    content: Readonly<ShowcaseTreeContentState>,
    messages: Readonly<ShowcaseTreeMessageState>,
    status: Readonly<ShowcaseTreeLoadStatus>,
  ): ShowcaseTreeLoadCallbacks {
    return {
      onError: (error: unknown): void => {
        status.setLoadError(errorText(error, "Could not load the showcase."));
      },
      onLoaded: (tree, pool): void => {
        content.setNodes(tree.nodes);
        content.setCategories(pool.categories);
        messages.setActionError("");
      },
      onSettled: (): void => {
        status.setLoading(false);
      },
    };
  },
  useShowcaseTreeContentState =
    function useShowcaseTreeContentState(): ShowcaseTreeContentState {
      const [nodes, setNodes] = useState<readonly DomainTypes.ShowcaseNode[]>(
          [],
        ),
        nodesReference = useRef(nodes),
        [categories, setCategories] = useState<readonly DomainTypes.Category[]>(
          [],
        );
      useEffect(() => {
        nodesReference.current = nodes;
      }, [nodes]);
      return {
        categories,
        nodes,
        nodesReference,
        setCategories,
        setNodes,
      };
    },
  useShowcaseTreeLoadStatus = function useShowcaseTreeLoadStatus(
    showcaseId: number,
  ): ShowcaseTreeLoadStatus {
    const [loading, setLoading] = useState(true),
      [loadError, setLoadError] = useState(""),
      [loadAttempt, setLoadAttempt] = useState(0),
      [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>(),
      loadKey = `${showcaseId}:${loadAttempt}`;
    return {
      loadAttempt,
      loadError,
      loadKey,
      loading,
      preparedLoadKey,
      setLoadAttempt,
      setLoadError,
      setLoading,
      setPreparedLoadKey,
    };
  },
  useShowcaseTreeMessageState =
    function useShowcaseTreeMessageState(): ShowcaseTreeMessageState {
      const [actionError, setActionError] = useState(""),
        [announcement, setAnnouncement] = useState("");
      return { actionError, announcement, setActionError, setAnnouncement };
    },
  useShowcaseTreeLoadEffect = function useShowcaseTreeLoadEffect({
    content,
    messages,
    showcaseId,
    status,
  }: Readonly<UseShowcaseTreeLoadEffectOptions>): void {
    const callbacks = createTreeLoadCallbacks(content, messages, status),
      callbacksReference = useRef(callbacks);
    useEffect(() => {
      callbacksReference.current = callbacks;
    });
    useEffect(() => {
      const returnValue = subscribeShowcaseTree(
        showcaseId,
        callbacksReference.current,
      );
      return returnValue;
    }, [status.loadAttempt, showcaseId]);
  },
  useShowcaseTreeLifecycle = function useShowcaseTreeLifecycle(
    parts: Readonly<ShowcaseTreeLifecycleParts>,
  ): void {
    prepareLoadState({
      loadKey: parts.status.loadKey,
      preparedLoadKey: parts.status.preparedLoadKey,
      setLoadError: parts.status.setLoadError,
      setLoading: parts.status.setLoading,
      setNodes: parts.content.setNodes,
      setPreparedLoadKey: parts.status.setPreparedLoadKey,
      showcaseId: parts.options.showcaseId,
    });
    useShowcaseTreeLoadEffect({
      content: parts.content,
      messages: parts.messages,
      showcaseId: parts.options.showcaseId,
      status: parts.status,
    });
  },
  showcaseTreeData = {
    useShowcaseTreeContentState,
    useShowcaseTreeLifecycle,
    useShowcaseTreeLoadStatus,
    useShowcaseTreeMessageState,
  };

export default showcaseTreeData;
