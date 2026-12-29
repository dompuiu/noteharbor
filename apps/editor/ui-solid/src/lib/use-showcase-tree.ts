/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, eslint/sort-keys, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types -- The use-showcase-tree module keeps the ported React structure and co-located handlers. */
import type { Setter } from "solid-js";
import type DomainTypes from "../types/domain";
import type ShowcaseTreeActionTypes from "./use-showcase-tree-actions-types";
import type UiTypes from "../types/ui";
import showcaseTreeData from "./use-showcase-tree-data";
import useShowcaseTreeActions from "./use-showcase-tree-actions";

type ShowcaseTreeActions = ShowcaseTreeActionTypes["ShowcaseTreeActions"];
type ShowcaseTreeActionContext =
  ShowcaseTreeActionTypes["ShowcaseTreeActionsContext"];

interface UseShowcaseTreeOptions {
  readonly showcaseId: number;
  readonly refreshShowcases?: () => Promise<void>;
  readonly toastHost: UiTypes.ToastHandle | undefined;
}

interface ShowcaseTreeStateFields {
  readonly actionError: string;
  readonly announcement: string;
  readonly categories: readonly DomainTypes.Category[];
  readonly loadAttempt: number;
  readonly loadError: string;
  readonly loading: boolean;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
}

interface ShowcaseTreeSetterFields {
  readonly setActionError: Setter<string>;
  readonly setAnnouncement: Setter<string>;
  readonly setLoadAttempt: Setter<number>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
}

interface UseShowcaseTreeResult
  extends
    ShowcaseTreeActions,
    ShowcaseTreeStateFields,
    ShowcaseTreeSetterFields {}

interface ShowcaseTreeParts {
  readonly content: ShowcaseTreeContentState;
  readonly messages: ShowcaseTreeMessageState;
  readonly options: Readonly<UseShowcaseTreeOptions>;
  readonly status: ShowcaseTreeLoadStatus;
}

type ShowcaseTreeContentState = ReturnType<
  typeof showcaseTreeData.useShowcaseTreeContentState
>;

type ShowcaseTreeLoadStatus = ReturnType<
  typeof showcaseTreeData.useShowcaseTreeLoadStatus
>;

type ShowcaseTreeMessageState = ReturnType<
  typeof showcaseTreeData.useShowcaseTreeMessageState
>;

const {
    useShowcaseTreeContentState: useShowcaseTreeContentStateSolid,
    useShowcaseTreeLifecycle: useShowcaseTreeLifecycleSolid,
    useShowcaseTreeLoadStatus: useShowcaseTreeLoadStatusSolid,
    useShowcaseTreeMessageState: useShowcaseTreeMessageStateSolid,
  } = showcaseTreeData,
  treeActionContextSolid = function treeActionContextSolid(
    partsSolid: Readonly<ShowcaseTreeParts>,
  ): ShowcaseTreeActionContext {
    return {
      get refreshShowcases() {
        return partsSolid.options.refreshShowcases;
      },
      get showcaseId() {
        return partsSolid.options.showcaseId;
      },
      setActionError: partsSolid.messages.setActionError,
      setCategories: partsSolid.content.setCategories,
      setNodes: partsSolid.content.setNodes,
      get toastHost() {
        return partsSolid.options.toastHost;
      },
      nodesReference: partsSolid.content.nodesReference,
    };
  },
  useShowcaseTreeActionBridgeSolid = function useShowcaseTreeActionBridgeSolid(
    partsSolid: Readonly<ShowcaseTreeParts>,
  ): ShowcaseTreeActions {
    return useShowcaseTreeActions(treeActionContextSolid(partsSolid));
  },
  buildTreeResultSolid = function buildTreeResultSolid(
    actionsSolid: Readonly<ShowcaseTreeActions>,
    partsSolid: Readonly<ShowcaseTreeParts>,
  ): UseShowcaseTreeResult {
    return {
      get actionError(): string {
        return partsSolid.messages.actionError;
      },
      get announcement(): string {
        return partsSolid.messages.announcement;
      },
      get categories(): readonly DomainTypes.Category[] {
        return partsSolid.content.categories;
      },
      get loadAttempt(): number {
        return partsSolid.status.loadAttempt;
      },
      get loadError(): string {
        return partsSolid.status.loadError;
      },
      get loading(): boolean {
        return partsSolid.status.loading;
      },
      get nodes(): readonly DomainTypes.ShowcaseNode[] {
        return partsSolid.content.nodes;
      },
      nodesRef: partsSolid.content.nodesReference,
      ...actionsSolid,
      setActionError: partsSolid.messages.setActionError,
      setAnnouncement: partsSolid.messages.setAnnouncement,
      setLoadAttempt: partsSolid.status.setLoadAttempt,
      setNodes: partsSolid.content.setNodes,
    };
  },
  useShowcaseTreeSolid = function useShowcaseTreeSolid(
    optionsSolid: Readonly<UseShowcaseTreeOptions>,
  ): UseShowcaseTreeResult {
    const contentSolid = useShowcaseTreeContentStateSolid(),
      statusSolid = useShowcaseTreeLoadStatusSolid(
        () => optionsSolid.showcaseId,
      ),
      messagesSolid = useShowcaseTreeMessageStateSolid(),
      partsSolid = {
        content: contentSolid,
        messages: messagesSolid,
        options: optionsSolid,
        status: statusSolid,
      };

    useShowcaseTreeLifecycleSolid(partsSolid);
    {
      const actionsSolid = useShowcaseTreeActionBridgeSolid(partsSolid);
      return buildTreeResultSolid(actionsSolid, partsSolid);
    }
  };

export default useShowcaseTreeSolid;
