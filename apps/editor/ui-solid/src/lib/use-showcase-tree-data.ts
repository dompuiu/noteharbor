/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/no-ternary, typescript/prefer-readonly-parameter-types -- The use-showcase-tree-data module keeps the ported React structure and co-located handlers. */
import { type Setter, createEffect, createSignal, untrack } from "solid-js";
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
  readonly setLoadError: Setter<string>;
  readonly setLoading: Setter<boolean>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
  readonly setPreparedLoadKey: Setter<string | undefined>;
  readonly showcaseId: number;
}

interface ShowcaseTreeContentState {
  readonly categories: readonly DomainTypes.Category[];
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly nodesReference: LockedReferenceObject<
    readonly DomainTypes.ShowcaseNode[]
  >;
  readonly setCategories: Setter<readonly DomainTypes.Category[]>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
  readonly setNodesValue: (
    update:
      | readonly DomainTypes.ShowcaseNode[]
      | ((
          currentSolid: readonly DomainTypes.ShowcaseNode[],
        ) => readonly DomainTypes.ShowcaseNode[]),
  ) => readonly DomainTypes.ShowcaseNode[];
}

interface ShowcaseTreeLoadStatus {
  readonly loadAttempt: number;
  readonly loadError: string;
  readonly loadKey: string;
  readonly loading: boolean;
  readonly preparedLoadKey: string | undefined;
  readonly setLoadAttempt: Setter<number>;
  readonly setLoadError: Setter<string>;
  readonly setLoading: Setter<boolean>;
  readonly setPreparedLoadKey: Setter<string | undefined>;
}

interface ShowcaseTreeMessageState {
  readonly actionError: string;
  readonly announcement: string;
  readonly setActionError: Setter<string>;
  readonly setAnnouncement: Setter<string>;
}

interface ShowcaseTreeLoadCallbacks {
  readonly onError: (errorSolid: unknown) => void;
  readonly onLoaded: (
    treeSolid: ApiTypes.ShowcaseTreePayload,
    poolSolid: ApiTypes.CategoriesPayload,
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
  readonly showcaseId: () => number;
  readonly status: ShowcaseTreeLoadStatus;
}

const {
    getCategories: getCategoriesSolid,
    getShowcaseTree: getShowcaseTreeSolid,
  } = apiModule,
  { errorText: errorTextSolid } = showcaseScreenModule,
  isValidShowcaseIdSolid = function isValidShowcaseIdSolid(
    showcaseIdSolid: number,
  ): boolean {
    return Number.isInteger(showcaseIdSolid) && showcaseIdSolid > 0;
  },
  prepareLoadStateSolid = function prepareLoadStateSolid(
    propertiesSolid: Readonly<PrepareLoadStateOptions>,
  ): void {
    if (propertiesSolid.preparedLoadKey === propertiesSolid.loadKey) {
      return;
    }
    propertiesSolid.setPreparedLoadKey(propertiesSolid.loadKey);
    if (!isValidShowcaseIdSolid(propertiesSolid.showcaseId)) {
      propertiesSolid.setNodes([]);
      propertiesSolid.setLoading(false);
      return;
    }
    propertiesSolid.setLoading(true);
    propertiesSolid.setLoadError("");
  },
  notifyTreeLoadSolid = function notifyTreeLoadSolid(
    isActiveSolid: () => boolean,
    callbackSolid: () => void,
  ): void {
    if (isActiveSolid()) {
      callbackSolid();
    }
  },
  fetchShowcaseTreeSolid = async function fetchShowcaseTreeSolid(
    showcaseIdSolid: number,
    callbacksSolid: Readonly<ShowcaseTreeLoadCallbacks>,
    isActiveSolid: () => boolean,
  ): Promise<void> {
    try {
      const [treeSolid, poolSolid] = await Promise.all([
        getShowcaseTreeSolid(showcaseIdSolid),
        getCategoriesSolid(),
      ]);
      notifyTreeLoadSolid(isActiveSolid, () => {
        callbacksSolid.onLoaded(treeSolid, poolSolid);
      });
    } catch (error: unknown) {
      notifyTreeLoadSolid(isActiveSolid, () => {
        callbacksSolid.onError(error);
      });
    }
    notifyTreeLoadSolid(isActiveSolid, callbacksSolid.onSettled);
  },
  subscribeShowcaseTreeSolid = function subscribeShowcaseTreeSolid(
    showcaseIdSolid: number,
    callbacksSolid: Readonly<ShowcaseTreeLoadCallbacks>,
  ): () => void {
    if (!isValidShowcaseIdSolid(showcaseIdSolid)) {
      return (): void => undefined;
    }
    let isActiveSolid = true;
    void fetchShowcaseTreeSolid(
      showcaseIdSolid,
      callbacksSolid,
      () => isActiveSolid,
    );
    return (): void => {
      isActiveSolid = false;
    };
  },
  createTreeLoadCallbacksSolid = function createTreeLoadCallbacksSolid(
    contentSolid: Readonly<ShowcaseTreeContentState>,
    messagesSolid: Readonly<ShowcaseTreeMessageState>,
    statusSolid: Readonly<ShowcaseTreeLoadStatus>,
  ): ShowcaseTreeLoadCallbacks {
    return {
      onError: (errorSolid: unknown): void => {
        statusSolid.setLoadError(
          errorTextSolid(errorSolid, "Could not load the showcase."),
        );
      },
      onLoaded: (treeSolid, poolSolid): void => {
        contentSolid.setNodes(treeSolid.nodes);
        contentSolid.setCategories(poolSolid.categories);
        messagesSolid.setActionError("");
      },
      onSettled: (): void => {
        statusSolid.setLoading(false);
      },
    };
  },
  createNodesSetterSolid = function createNodesSetterSolid(
    setNodesSignalSolid: Setter<readonly DomainTypes.ShowcaseNode[]>,
    nodesReferenceSolid: LockedReferenceObject<
      readonly DomainTypes.ShowcaseNode[]
    >,
  ): ShowcaseTreeContentState["setNodesValue"] {
    return function setNodesValueSolid(
      updateSolid,
    ): readonly DomainTypes.ShowcaseNode[] {
      const nextSolid =
        typeof updateSolid === "function"
          ? updateSolid(nodesReferenceSolid.current)
          : updateSolid;
      nodesReferenceSolid.current = nextSolid;
      setNodesSignalSolid(() => nextSolid);
      return nextSolid;
    };
  },
  useShowcaseTreeContentStateSolid =
    function useShowcaseTreeContentStateSolid(): ShowcaseTreeContentState {
      const [nodesSolid, setNodesSignalSolid] = createSignal<
          readonly DomainTypes.ShowcaseNode[]
        >([]),
        nodesReferenceSolid: LockedReferenceObject<
          readonly DomainTypes.ShowcaseNode[]
        > = { current: untrack(nodesSolid) },
        [categoriesSolid, setCategoriesSolid] = createSignal<
          readonly DomainTypes.Category[]
        >([]),
        setNodesValueSolid = createNodesSetterSolid(
          setNodesSignalSolid,
          nodesReferenceSolid,
        );
      return {
        get categories(): readonly DomainTypes.Category[] {
          return categoriesSolid();
        },
        get nodes(): readonly DomainTypes.ShowcaseNode[] {
          return nodesSolid();
        },
        nodesReference: nodesReferenceSolid,
        setCategories: setCategoriesSolid,
        setNodes: setNodesValueSolid,
        setNodesValue: setNodesValueSolid,
      };
    },
  useShowcaseTreeLoadStatusSolid = function useShowcaseTreeLoadStatusSolid(
    showcaseIdSolid: () => number,
  ): ShowcaseTreeLoadStatus {
    const [loadingSolid, setLoadingSolid] = createSignal(
        isValidShowcaseIdSolid(untrack(showcaseIdSolid)),
      ),
      [loadErrorSolid, setLoadErrorSolid] = createSignal(""),
      [loadAttemptSolid, setLoadAttemptSolid] = createSignal(0),
      [preparedLoadKeySolid, setPreparedLoadKeySolid] = createSignal<
        string | undefined
      >(),
      loadKeySolid = (): string =>
        `${String(showcaseIdSolid())}:${String(loadAttemptSolid())}`;
    return {
      get loadAttempt(): number {
        return loadAttemptSolid();
      },
      get loadError(): string {
        return loadErrorSolid();
      },
      get loadKey(): string {
        return loadKeySolid();
      },
      get loading(): boolean {
        return loadingSolid();
      },
      get preparedLoadKey(): string | undefined {
        return preparedLoadKeySolid();
      },
      setLoadAttempt: setLoadAttemptSolid,
      setLoadError: setLoadErrorSolid,
      setLoading: setLoadingSolid,
      setPreparedLoadKey: setPreparedLoadKeySolid,
    };
  },
  useShowcaseTreeMessageStateSolid =
    function useShowcaseTreeMessageStateSolid(): ShowcaseTreeMessageState {
      const [actionErrorSolid, setActionErrorSolid] = createSignal(""),
        [announcementSolid, setAnnouncementSolid] = createSignal("");
      return {
        get actionError(): string {
          return actionErrorSolid();
        },
        get announcement(): string {
          return announcementSolid();
        },
        setActionError: setActionErrorSolid,
        setAnnouncement: setAnnouncementSolid,
      };
    },
  useShowcaseTreeLoadEffectSolid = function useShowcaseTreeLoadEffectSolid({
    content: contentSolid,
    messages: messagesSolid,
    showcaseId: showcaseIdSolid,
    status: statusSolid,
  }: Readonly<UseShowcaseTreeLoadEffectOptions>): void {
    const callbacksSolid = createTreeLoadCallbacksSolid(
      contentSolid,
      messagesSolid,
      statusSolid,
    );
    createEffect(
      () => {
        return {
          loadAttempt: statusSolid.loadAttempt,
          showcaseId: showcaseIdSolid(),
        };
      },
      (currentSolid) => {
        return subscribeShowcaseTreeSolid(
          currentSolid.showcaseId,
          callbacksSolid,
        );
      },
    );
  },
  useShowcaseTreeLifecycleSolid = function useShowcaseTreeLifecycleSolid(
    partsSolid: Readonly<ShowcaseTreeLifecycleParts>,
  ): void {
    createEffect(
      () => {
        return {
          loadKey: partsSolid.status.loadKey,
          showcaseId: partsSolid.options.showcaseId,
        };
      },
      (currentSolid) => {
        const preparedLoadKeySolid = untrack(
          () => partsSolid.status.preparedLoadKey,
        );
        prepareLoadStateSolid({
          loadKey: currentSolid.loadKey,
          preparedLoadKey: preparedLoadKeySolid,
          setLoadError: partsSolid.status.setLoadError,
          setLoading: partsSolid.status.setLoading,
          setNodes: partsSolid.content.setNodes,
          setPreparedLoadKey: partsSolid.status.setPreparedLoadKey,
          showcaseId: currentSolid.showcaseId,
        });
      },
    );
    useShowcaseTreeLoadEffectSolid({
      content: partsSolid.content,
      messages: partsSolid.messages,
      showcaseId: () => partsSolid.options.showcaseId,
      status: partsSolid.status,
    });
  },
  showcaseTreeDataSolid = {
    useShowcaseTreeContentState: useShowcaseTreeContentStateSolid,
    useShowcaseTreeLifecycle: useShowcaseTreeLifecycleSolid,
    useShowcaseTreeLoadStatus: useShowcaseTreeLoadStatusSolid,
    useShowcaseTreeMessageState: useShowcaseTreeMessageStateSolid,
  };

export default showcaseTreeDataSolid;
