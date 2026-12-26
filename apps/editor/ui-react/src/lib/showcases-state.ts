"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

type ShowcasesState = readonly DomainTypes.Showcase[];
type ShowcasesSetter = Dispatch<SetStateAction<ShowcasesState>>;

interface ShowcaseDeleteOptions {
  readonly setShowcases: ShowcasesSetter;
  readonly showcases: ShowcasesState;
}

interface ShowcaseListValues {
  readonly loadingShowcases: boolean;
  readonly setLoadingShowcases: Dispatch<SetStateAction<boolean>>;
  readonly setShowcases: ShowcasesSetter;
  readonly setShowcasesError: Dispatch<SetStateAction<string>>;
  readonly showcases: ShowcasesState;
  readonly showcasesError: string;
}

interface ShowcaseListState {
  readonly loadingShowcases: boolean;
  readonly refreshShowcases: () => Promise<void>;
  readonly setShowcases: ShowcasesSetter;
  readonly showcases: ShowcasesState;
  readonly showcasesError: string;
}

interface ShowcaseHandlers {
  readonly createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
  readonly deleteShowcase: (
    showcaseId: number,
  ) => Promise<{ nextShowcaseId: number | undefined }>;
  readonly renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
  readonly reorderShowcases: (
    ids: readonly number[],
  ) => Promise<readonly DomainTypes.Showcase[]>;
}

interface ShowcasesRefresherOptions {
  readonly setLoadingShowcases: Dispatch<SetStateAction<boolean>>;
  readonly setShowcases: ShowcasesSetter;
  readonly setShowcasesError: Dispatch<SetStateAction<string>>;
}

type ShowcasesLoad =
  | { readonly ok: true; readonly showcases: ShowcasesState }
  | { readonly ok: false; readonly error: unknown };

const {
    createShowcase: createShowcaseRequest,
    deleteShowcase: deleteShowcaseRequest,
    getShowcases,
    renameShowcase: renameShowcaseRequest,
    reorderShowcases: reorderShowcasesRequest,
  } = apiModule,
  requestShowcases = async function requestShowcases(): Promise<ShowcasesLoad> {
    try {
      const payload = await getShowcases();
      return {
        ok: true,
        showcases: payload.showcases,
      };
    } catch (error) {
      return { error, ok: false };
    }
  },
  showcaseErrorMessage = function showcaseErrorMessage(error: unknown): string {
    if (Error.isError(error)) {
      return error.message;
    }
    return String(error);
  },
  applyShowcasesLoadResult = function applyShowcasesLoadResult(
    setShowcases: ShowcasesSetter,
    setShowcasesError: Dispatch<SetStateAction<string>>,
    result: ShowcasesLoad,
  ): void {
    if (result.ok) {
      setShowcases(result.showcases);
    } else {
      setShowcasesError(showcaseErrorMessage(result.error));
    }
  },
  createInitialShowcasesLoader = function createInitialShowcasesLoader(
    applyLoad: (result: ShowcasesLoad) => void,
    setLoadingShowcases: Dispatch<SetStateAction<boolean>>,
  ): () => void {
    let isActive = true;
    void requestShowcases().then((result) => {
      if (!isActive) {
        return;
      }
      applyLoad(result);
      setLoadingShowcases(false);
    });
    return (): void => {
      isActive = false;
    };
  },
  useInitialShowcasesLoad = function useInitialShowcasesLoad(
    setShowcases: ShowcasesSetter,
    setShowcasesError: Dispatch<SetStateAction<string>>,
    setLoadingShowcases: Dispatch<SetStateAction<boolean>>,
  ): void {
    const applyInitialShowcasesLoad = useEffectEvent(
      (result: ShowcasesLoad): void => {
        applyShowcasesLoadResult(setShowcases, setShowcasesError, result);
      },
    );
    useEffect(() => {
      const cleanup = createInitialShowcasesLoader(
        applyInitialShowcasesLoad,
        setLoadingShowcases,
      );
      return cleanup;
    }, [setLoadingShowcases]);
  },
  createShowcasesRefresher = function createShowcasesRefresher({
    setLoadingShowcases,
    setShowcases,
    setShowcasesError,
  }: ShowcasesRefresherOptions): () => Promise<void> {
    return async function refreshShowcases(): Promise<void> {
      setLoadingShowcases(true);
      setShowcasesError("");
      const result = await requestShowcases();
      applyShowcasesLoadResult(setShowcases, setShowcasesError, result);
      setLoadingShowcases(false);
    };
  },
  useShowcaseListValues = function useShowcaseListValues(): ShowcaseListValues {
    const [showcases, setShowcases] = useState<ShowcasesState>([]),
      [loadingShowcases, setLoadingShowcases] = useState(true),
      [showcasesError, setShowcasesError] = useState("");
    useInitialShowcasesLoad(
      setShowcases,
      setShowcasesError,
      setLoadingShowcases,
    );
    return {
      loadingShowcases,
      setLoadingShowcases,
      setShowcases,
      setShowcasesError,
      showcases,
      showcasesError,
    };
  },
  useShowcaseListState = function useShowcaseListState(): ShowcaseListState {
    const values = useShowcaseListValues(),
      refreshShowcases = createShowcasesRefresher({
        setLoadingShowcases: values.setLoadingShowcases,
        setShowcases: values.setShowcases,
        setShowcasesError: values.setShowcasesError,
      });
    return {
      loadingShowcases: values.loadingShowcases,
      refreshShowcases,
      setShowcases: values.setShowcases,
      showcases: values.showcases,
      showcasesError: values.showcasesError,
    };
  },
  showcaseCreation = function showcaseCreation(
    setShowcases: ShowcasesSetter,
  ): (name?: string) => Promise<DomainTypes.Showcase> {
    return async function createShowcase(
      name?: string,
    ): Promise<DomainTypes.Showcase> {
      const payload = await createShowcaseRequest(name),
        createdShowcase = payload.showcase;
      // A new showcase has the highest `display_order`, so it appends.
      setShowcases((current) => [...current, createdShowcase]);
      return createdShowcase;
    };
  },
  replaceShowcaseRow = function replaceShowcaseRow(
    showcases: ShowcasesState,
    updatedShowcase: DomainTypes.Showcase,
  ): ShowcasesState {
    return showcases.map((showcase) => {
      if (showcase.id === updatedShowcase.id) {
        return { ...showcase, ...updatedShowcase };
      }
      return showcase;
    });
  },
  // Reconcile the list from a single server row after a mutation, rather than
  // Refetching every showcase. A full refresh flips `loadingShowcases`, which
  // Would blank the sidebar and the screen mid-edit.
  showcaseRowApplier = function showcaseRowApplier(
    setShowcases: ShowcasesSetter,
  ): (updatedShowcase: DomainTypes.Showcase | undefined) => void {
    return function applyShowcaseRow(
      updatedShowcase: DomainTypes.Showcase | undefined,
    ): void {
      if (!updatedShowcase) {
        return;
      }
      setShowcases((current) => replaceShowcaseRow(current, updatedShowcase));
    };
  },
  showcaseRenamer = function showcaseRenamer(
    applyShowcaseRow: (
      updatedShowcase: DomainTypes.Showcase | undefined,
    ) => void,
  ): (showcaseId: number, name: string) => Promise<DomainTypes.Showcase> {
    return async function renameShowcase(
      showcaseId: number,
      name: string,
    ): Promise<DomainTypes.Showcase> {
      const payload = await renameShowcaseRequest(showcaseId, name);
      applyShowcaseRow(payload.showcase);
      return payload.showcase;
    };
  },
  showcaseReorder = function showcaseReorder(
    setShowcases: ShowcasesSetter,
  ): (ids: readonly number[]) => Promise<readonly DomainTypes.Showcase[]> {
    return async function reorderShowcases(
      ids: readonly number[],
    ): Promise<readonly DomainTypes.Showcase[]> {
      const payload = await reorderShowcasesRequest(ids),
        nextShowcases = payload.showcases;
      // Apply the server's order directly instead of refetching: a reorder is
      // Not a load, and flipping the loading flag would blank the list mid-drag.
      setShowcases(nextShowcases);
      return nextShowcases;
    };
  },
  nextShowcaseForDelete = function nextShowcaseForDelete(
    showcases: ShowcasesState,
    showcaseId: number,
  ): DomainTypes.Showcase | undefined {
    const index = showcases.findIndex((showcase) => showcase.id === showcaseId);
    return showcases[index + 1] ?? undefined;
  },
  // Deleting hands back the showcase that follows in display order so the
  // Caller can open it; when the deleted showcase was last, there is none and
  // The caller falls back to the collections home.
  showcaseDelete = function showcaseDelete({
    setShowcases,
    showcases,
  }: ShowcaseDeleteOptions): (
    showcaseId: number,
  ) => Promise<{ nextShowcaseId: number | undefined }> {
    return async function deleteShowcase(
      showcaseId: number,
    ): Promise<{ nextShowcaseId: number | undefined }> {
      const nextShowcase = nextShowcaseForDelete(showcases, showcaseId);
      await deleteShowcaseRequest(showcaseId);
      setShowcases((current) =>
        current.filter((showcase) => showcase.id !== showcaseId),
      );
      return { nextShowcaseId: nextShowcase?.id ?? undefined };
    };
  },
  useShowcaseHandlers = function useShowcaseHandlers(
    showcases: ShowcasesState,
    setShowcases: ShowcasesSetter,
  ): ShowcaseHandlers {
    const applyShowcaseRow = showcaseRowApplier(setShowcases),
      handleDeleteShowcase = showcaseDelete({ setShowcases, showcases }),
      handleCreateShowcase = showcaseCreation(setShowcases),
      handleRenameShowcase = showcaseRenamer(applyShowcaseRow),
      handleReorderShowcases = showcaseReorder(setShowcases);
    return {
      createShowcase: handleCreateShowcase,
      deleteShowcase: handleDeleteShowcase,
      renameShowcase: handleRenameShowcase,
      reorderShowcases: handleReorderShowcases,
    };
  },
  showcasesStateModule = {
    useShowcaseHandlers,
    useShowcaseListState,
  };

export default showcasesStateModule;
