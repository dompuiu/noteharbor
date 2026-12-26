"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useId,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type { DuplicateTreeState } from "../lib/showcase-duplicate";
import apiModule from "../lib/api";
import chooseLazy from "../lib/choose-lazy";
import errorsModule from "../lib/errors";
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
  readonly setBusy: (isBusy: boolean) => void;
  readonly setError: (message: string) => void;
}

interface DuplicateDialogSelection {
  readonly parentId: number | undefined;
  readonly retryCount: number;
  readonly selectedId: number | undefined;
  readonly setParentId: Dispatch<SetStateAction<number | undefined>>;
  readonly setRetryCount: Dispatch<SetStateAction<number>>;
  readonly setSelectedId: Dispatch<SetStateAction<number | undefined>>;
}

interface DuplicateTreePayload {
  readonly setTree: (tree: DuplicateTreeState) => void;
  readonly treeQueryKey: string | undefined;
}

type DuplicateTreeStateSetter = (tree: DuplicateTreeState) => void;
type DuplicateParentIdSetter = Dispatch<SetStateAction<number | undefined>>;

type DuplicateTreeFetchResult =
  | { readonly error: unknown; readonly ok: false }
  | {
      readonly ok: true;
      readonly payload: Awaited<ReturnType<typeof getShowcaseTree>>;
    };

const { containerNodes } = showcaseTreeModule,
  { errorMessage } = errorsModule,
  { getShowcaseTree } = apiModule,
  { initialShowcaseId, usePreparedTreeQuery } =
    showcaseDuplicateDialogHelpersModule,
  createInitialTreeState =
    function createInitialTreeState(): DuplicateTreeState {
      return { choices: [], error: "", status: "loading" };
    },
  applyReadyTreePayload = function applyReadyTreePayload(
    payload: Awaited<ReturnType<typeof getShowcaseTree>>,
    setTree: DuplicateTreeStateSetter,
    setParentId: DuplicateParentIdSetter,
  ): void {
    const choices = containerNodes(payload.nodes);
    setTree({ choices, error: "", status: "ready" });
    setParentId(choices[0]?.id ?? undefined);
  },
  createFailedTreeState = function createFailedTreeState(
    loadError: unknown,
  ): DuplicateTreeState {
    return {
      choices: [],
      error: errorMessage(loadError) || "Could not load the showcase.",
      status: "failed",
    };
  },
  useDuplicateDialogSlugs = function useDuplicateDialogSlugs(
    source: DomainTypes.ShowcaseNode,
  ): DuplicateDialogSlugs {
    const headingId = useId(),
      parentHeadingId = useId(),
      isGrouping = source.node_type === "grouping",
      noun = chooseLazy(
        isGrouping,
        () => "grouping",
        () => "category",
      );
    return { headingId, isGrouping, noun, parentHeadingId };
  },
  useDuplicateDialogStatus =
    function useDuplicateDialogStatus(): DuplicateDialogStatus {
      const [busy, setBusy] = useState(false),
        [error, setError] = useState(""),
        state = { busy, error },
        setters = { setBusy, setError };
      return { ...state, ...setters };
    },
  useDuplicateDialogSelection = function useDuplicateDialogSelection(
    source: DomainTypes.ShowcaseNode,
    showcases: readonly DomainTypes.Showcase[],
    isGrouping: boolean,
  ): DuplicateDialogSelection {
    const [selectedId, setSelectedId] = useState<number | undefined>(() =>
        initialShowcaseId(showcases, isGrouping, source),
      ),
      [parentId, setParentId] = useState<number | undefined>(),
      [retryCount, setRetryCount] = useState(0);
    return {
      parentId,
      retryCount,
      selectedId,
      setParentId,
      setRetryCount,
      setSelectedId,
    };
  },
  fetchDuplicateTree = async function fetchDuplicateTree(
    selectedId: number,
  ): Promise<DuplicateTreeFetchResult> {
    try {
      return { ok: true, payload: await getShowcaseTree(selectedId) };
    } catch (error) {
      return { error, ok: false };
    }
  },
  applyTreeLoadResult = function applyTreeLoadResult(
    result: DuplicateTreeFetchResult,
    options: {
      readonly selection: DuplicateDialogSelection;
      readonly treeState: DuplicateTreePayload;
    },
  ): void {
    if (!result.ok) {
      options.treeState.setTree(createFailedTreeState(result.error));
      return;
    }
    applyReadyTreePayload(
      result.payload,
      options.treeState.setTree,
      options.selection.setParentId,
    );
  },
  loadDuplicateTree = async function loadDuplicateTree(
    options: {
      readonly selectedId: number;
      readonly selection: DuplicateDialogSelection;
      readonly treeState: DuplicateTreePayload;
    },
    isActive: () => boolean,
  ): Promise<void> {
    const result = await fetchDuplicateTree(options.selectedId);
    if (!isActive()) {
      return;
    }
    applyTreeLoadResult(result, options);
  },
  loadTargetFor = function loadTargetFor(
    selectedId: number | undefined,
    treeQueryKey: string | undefined,
  ): number | undefined {
    if (treeQueryKey === undefined || selectedId === undefined) {
      return undefined;
    }
    return selectedId;
  },
  runTreeLoad = function runTreeLoad(options: {
    readonly selectedId: number;
    readonly selection: DuplicateDialogSelection;
    readonly treeState: DuplicateTreePayload;
  }): () => void {
    const loadingState = { isActive: true };
    void loadDuplicateTree(options, () => loadingState.isActive);
    return (): void => {
      loadingState.isActive = false;
    };
  },
  startDuplicateTreeLoad = function startDuplicateTreeLoad(
    selection: DuplicateDialogSelection,
    treeState: DuplicateTreePayload,
  ): () => void {
    const selectedId = loadTargetFor(
      selection.selectedId,
      treeState.treeQueryKey,
    );
    if (selectedId === undefined) {
      return (): void => undefined;
    }
    return runTreeLoad({ selectedId, selection, treeState });
  },
  buildDuplicateTreeQueryKey = function buildDuplicateTreeQueryKey(
    isGrouping: boolean,
    selectedId: number | undefined,
    retryCount: number,
  ): string | undefined {
    if (!isGrouping || selectedId === undefined) {
      return undefined;
    }
    return `${String(selectedId)}:${retryCount}`;
  },
  useDuplicateTreeFetch = function useDuplicateTreeFetch(
    slugs: DuplicateDialogSlugs,
    selection: DuplicateDialogSelection,
    treeState: DuplicateTreePayload,
  ): void {
    const startLoad = useEffectEvent(() =>
      startDuplicateTreeLoad(selection, treeState),
    );
    useEffect(
      () => startLoad(),
      [
        slugs.isGrouping,
        selection.retryCount,
        selection.selectedId,
        treeState.treeQueryKey,
      ],
    );
  },
  useDuplicateDialogTree = function useDuplicateDialogTree(
    slugs: DuplicateDialogSlugs,
    selection: DuplicateDialogSelection,
  ): { readonly tree: DuplicateTreeState } {
    const [tree, setTree] = useState<DuplicateTreeState>(
        createInitialTreeState,
      ),
      treeQueryKey = buildDuplicateTreeQueryKey(
        slugs.isGrouping,
        selection.selectedId,
        selection.retryCount,
      );
    usePreparedTreeQuery(treeQueryKey, setTree, selection.setParentId);
    useDuplicateTreeFetch(slugs, selection, { setTree, treeQueryKey });
    return { tree };
  },
  showcaseDuplicateDialogTreeModule = {
    useDuplicateDialogSelection,
    useDuplicateDialogSlugs,
    useDuplicateDialogStatus,
    useDuplicateDialogTree,
  };

export default showcaseDuplicateDialogTreeModule;
