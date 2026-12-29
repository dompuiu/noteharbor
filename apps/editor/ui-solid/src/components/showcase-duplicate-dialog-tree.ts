/* oxlint-disable eslint/max-lines-per-function, unicorn-js/consistent-arrow-return-style, unicorn/catch-error-name, unicorn/no-useless-undefined -- The showcase-duplicate-dialog-tree module keeps the ported React structure and co-located handlers. */
import { type Setter, createEffect, createMemo, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import type { DuplicateTreeState } from "../lib/showcase-duplicate";
import apiModule from "../lib/api";
import chooseLazy from "../lib/choose-lazy";
import errorsModule from "../lib/errors";
import reactiveModule from "../lib/reactive";
import showcaseDuplicateDialogHelpersModule from "./showcase-duplicate-dialog-helpers";
import showcaseTreeModule from "../lib/showcase-tree";

interface DuplicateDialogSlugs {
  readonly headingId: string;
  readonly isGrouping: boolean;
  readonly noun: string;
  readonly parentHeadingId: string;
}

interface DuplicateDialogStatus {
  readonly busy: boolean;
  readonly error: string;
  readonly setBusy: Setter<boolean>;
  readonly setError: Setter<string>;
}

interface DuplicateDialogSelection {
  readonly parentId: number | undefined;
  readonly retryCount: number;
  readonly selectedId: number | undefined;
  readonly setParentId: Setter<number | undefined>;
  readonly setRetryCount: Setter<number>;
  readonly setSelectedId: Setter<number | undefined>;
}

interface DuplicateTreePayload {
  readonly setTree: Setter<DuplicateTreeState>;
  readonly treeQueryKey: string | undefined;
}

type DuplicateTreeFetchResult =
  | { readonly error: unknown; readonly ok: false }
  | {
      readonly ok: true;
      readonly payload: Awaited<ReturnType<typeof getShowcaseTreeSolid>>;
    };

const { containerNodes: containerNodesSolid } = showcaseTreeModule,
  { errorMessage: errorMessageSolid } = errorsModule,
  { getShowcaseTree: getShowcaseTreeSolid } = apiModule,
  {
    initialShowcaseId: initialShowcaseIdSolid,
    usePreparedTreeQuery: usePreparedTreeQuerySolid,
  } = showcaseDuplicateDialogHelpersModule,
  { createDomId: createDomIdSolid } = reactiveModule,
  createInitialTreeStateSolid =
    function createInitialTreeStateSolid(): DuplicateTreeState {
      return { choices: [], error: "", status: "loading" };
    },
  applyReadyTreePayloadSolid = function applyReadyTreePayloadSolid(
    payloadSolid: Awaited<ReturnType<typeof getShowcaseTreeSolid>>,
    setTreeSolid: Setter<DuplicateTreeState>,
    setParentIdSolid: Setter<number | undefined>,
  ): void {
    const choicesSolid = containerNodesSolid(payloadSolid.nodes);
    setTreeSolid({ choices: choicesSolid, error: "", status: "ready" });
    setParentIdSolid(choicesSolid[0]?.id ?? undefined);
  },
  createFailedTreeStateSolid = function createFailedTreeStateSolid(
    loadErrorSolid: unknown,
  ): DuplicateTreeState {
    return {
      choices: [],
      error:
        errorMessageSolid(loadErrorSolid) || "Could not load the showcase.",
      status: "failed",
    };
  },
  useDuplicateDialogSlugsSolid = function useDuplicateDialogSlugsSolid(
    sourceSolid: () => DomainTypes.ShowcaseNode,
  ): DuplicateDialogSlugs {
    const headingIdSolid = createDomIdSolid("duplicate-heading"),
      parentHeadingIdSolid = createDomIdSolid("duplicate-parents"),
      isGroupingSolid = createMemo(
        (): boolean => sourceSolid().node_type === "grouping",
      ),
      nounSolid = createMemo((): string =>
        chooseLazy(
          isGroupingSolid(),
          () => "grouping",
          () => "category",
        ),
      );
    return {
      headingId: headingIdSolid,
      get isGrouping(): boolean {
        return isGroupingSolid();
      },
      get noun(): string {
        return nounSolid();
      },
      parentHeadingId: parentHeadingIdSolid,
    };
  },
  useDuplicateDialogStatusSolid =
    function useDuplicateDialogStatusSolid(): DuplicateDialogStatus {
      const [busySolid, setBusy] = createSignal(false),
        [errorSolid, setError] = createSignal("");
      return {
        get busy(): boolean {
          return busySolid();
        },
        get error(): string {
          return errorSolid();
        },
        setBusy,
        setError,
      };
    },
  useDuplicateDialogSelectionSolid = function useDuplicateDialogSelectionSolid(
    sourceSolid: () => DomainTypes.ShowcaseNode,
    showcasesSolid: () => readonly DomainTypes.Showcase[],
    isGroupingSolid: () => boolean,
  ): DuplicateDialogSelection {
    const [selectedIdSignal, setSelectedId] = createSignal<number | undefined>(
        () =>
          initialShowcaseIdSolid(
            showcasesSolid(),
            isGroupingSolid(),
            sourceSolid(),
          ),
      ),
      [parentIdSignal, setParentId] = createSignal<number | undefined>(
        undefined,
      ),
      [retryCountSignal, setRetryCount] = createSignal(0);
    return {
      get parentId(): number | undefined {
        return parentIdSignal();
      },
      get retryCount(): number {
        return retryCountSignal();
      },
      get selectedId(): number | undefined {
        return selectedIdSignal();
      },
      setParentId,
      setRetryCount,
      setSelectedId,
    };
  },
  fetchDuplicateTreeSolid = async function fetchDuplicateTreeSolid(
    selectedIdSolid: number,
  ): Promise<DuplicateTreeFetchResult> {
    try {
      return {
        ok: true,
        payload: await getShowcaseTreeSolid(selectedIdSolid),
      };
    } catch (errorSolid) {
      return { error: errorSolid, ok: false };
    }
  },
  applyTreeLoadResultSolid = function applyTreeLoadResultSolid(
    resultSolid: DuplicateTreeFetchResult,
    optionsSolid: {
      readonly selection: DuplicateDialogSelection;
      readonly treeState: DuplicateTreePayload;
    },
  ): void {
    if (!resultSolid.ok) {
      optionsSolid.treeState.setTree(
        createFailedTreeStateSolid(resultSolid.error),
      );
      return;
    }
    applyReadyTreePayloadSolid(
      resultSolid.payload,
      optionsSolid.treeState.setTree,
      optionsSolid.selection.setParentId,
    );
  },
  loadDuplicateTreeSolid = async function loadDuplicateTreeSolid(
    optionsSolid: {
      readonly selectedId: number;
      readonly selection: DuplicateDialogSelection;
      readonly treeState: DuplicateTreePayload;
    },
    isActiveSolid: () => boolean,
  ): Promise<void> {
    const resultSolid = await fetchDuplicateTreeSolid(optionsSolid.selectedId);
    if (!isActiveSolid()) {
      return;
    }
    applyTreeLoadResultSolid(resultSolid, optionsSolid);
  },
  loadTargetForSolid = function loadTargetForSolid(
    selectedIdSolid: number | undefined,
    treeQueryKeySolid: string | undefined,
  ): number | undefined {
    if (treeQueryKeySolid === undefined || selectedIdSolid === undefined) {
      return undefined;
    }
    return selectedIdSolid;
  },
  runTreeLoadSolid = function runTreeLoadSolid(optionsSolid: {
    readonly selectedId: number;
    readonly selection: DuplicateDialogSelection;
    readonly treeState: DuplicateTreePayload;
  }): () => void {
    const loadingStateSolid = { isActive: true };
    void loadDuplicateTreeSolid(
      optionsSolid,
      (): boolean => loadingStateSolid.isActive,
    );
    return (): void => {
      loadingStateSolid.isActive = false;
    };
  },
  buildDuplicateTreeQueryKeySolid = function buildDuplicateTreeQueryKeySolid(
    isGroupingSolid: boolean,
    selectedIdSolid: number | undefined,
    retryCountSolid: number,
  ): string | undefined {
    if (!isGroupingSolid || selectedIdSolid === undefined) {
      return undefined;
    }
    return `${String(selectedIdSolid)}:${retryCountSolid}`;
  },
  useDuplicateTreeFetchSolid = function useDuplicateTreeFetchSolid(
    slugsSolid: DuplicateDialogSlugs,
    selectionSolid: DuplicateDialogSelection,
    treeStateSolid: DuplicateTreePayload,
  ): void {
    createEffect(
      () => ({
        isGroupingSolid: slugsSolid.isGrouping,
        retryCountSolid: selectionSolid.retryCount,
        selectedIdSolid: selectionSolid.selectedId,
        treeQueryKeySolid: treeStateSolid.treeQueryKey,
      }),
      (stateSolid): (() => void) => {
        const selectedIdSolid = loadTargetForSolid(
          stateSolid.selectedIdSolid,
          stateSolid.treeQueryKeySolid,
        );
        if (selectedIdSolid === undefined) {
          return (): void => undefined;
        }
        return runTreeLoadSolid({
          selectedId: selectedIdSolid,
          selection: selectionSolid,
          treeState: treeStateSolid,
        });
      },
    );
  },
  useDuplicateDialogTreeSolid = function useDuplicateDialogTreeSolid(
    slugsSolid: DuplicateDialogSlugs,
    selectionSolid: DuplicateDialogSelection,
  ): { readonly tree: DuplicateTreeState } {
    const [treeSignal, setTree] = createSignal<DuplicateTreeState>(
        createInitialTreeStateSolid(),
      ),
      treeQueryKeySolid = createMemo((): string | undefined =>
        buildDuplicateTreeQueryKeySolid(
          slugsSolid.isGrouping,
          selectionSolid.selectedId,
          selectionSolid.retryCount,
        ),
      ),
      treeStateSolid: DuplicateTreePayload = {
        setTree,
        get treeQueryKey(): string | undefined {
          return treeQueryKeySolid();
        },
      };
    usePreparedTreeQuerySolid(
      treeQueryKeySolid,
      setTree,
      selectionSolid.setParentId,
    );
    useDuplicateTreeFetchSolid(slugsSolid, selectionSolid, treeStateSolid);
    return {
      get tree(): DuplicateTreeState {
        return treeSignal();
      },
    };
  },
  showcaseDuplicateDialogTreeModuleSolid = {
    useDuplicateDialogSelection: useDuplicateDialogSelectionSolid,
    useDuplicateDialogSlugs: useDuplicateDialogSlugsSolid,
    useDuplicateDialogStatus: useDuplicateDialogStatusSolid,
    useDuplicateDialogTree: useDuplicateDialogTreeSolid,
  };

export default showcaseDuplicateDialogTreeModuleSolid;
