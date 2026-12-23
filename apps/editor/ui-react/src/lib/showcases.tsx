import {
  type Dispatch,
  type JSX,
  type SetStateAction,
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import apiModule from "./api";

interface ShowcasesContextValue {
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly loadingShowcases: boolean;
  readonly showcasesError: string;
  readonly createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
  readonly deleteShowcase: (
    showcaseId: number,
  ) => Promise<{ nextShowcaseId: number | undefined }>;
  readonly refreshShowcases: () => Promise<void>;
  readonly renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
  readonly reorderShowcases: (
    ids: readonly number[],
  ) => Promise<readonly DomainTypes.Showcase[]>;
}

interface ShowcaseDeleteOptions {
  readonly setShowcases: Dispatch<
    SetStateAction<readonly DomainTypes.Showcase[]>
  >;
  readonly showcases: readonly DomainTypes.Showcase[];
}

const {
    createShowcase: createShowcaseRequest,
    deleteShowcase: deleteShowcaseRequest,
    getShowcases,
    renameShowcase: renameShowcaseRequest,
    reorderShowcases: reorderShowcasesRequest,
  } = apiModule,
  ShowcasesContext = createContext<ShowcasesContextValue | undefined>(
    undefined,
  ),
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
  useShowcaseListState = function useShowcaseListState(): {
    loadingShowcases: boolean;
    refreshShowcases: () => Promise<void>;
    setShowcases: Dispatch<SetStateAction<readonly DomainTypes.Showcase[]>>;
    showcases: readonly DomainTypes.Showcase[];
    showcasesError: string;
  } {
    const [showcases, setShowcases] = useState<readonly DomainTypes.Showcase[]>(
        [],
      ),
      [loadingShowcases, setLoadingShowcases] = useState(true),
      [showcasesError, setShowcasesError] = useState("");
    {
      const applyShowcasesLoad = function applyShowcasesLoad(
        result: ShowcasesLoad,
      ): void {
        if (result.ok) {
          setShowcases(result.showcases);
        } else {
          setShowcasesError(showcaseErrorMessage(result.error));
        }
      };
      {
        const loadShowcases = async function loadShowcases(): Promise<void> {
          const result = await requestShowcases();
          applyShowcasesLoad(result);
          setLoadingShowcases(false);
        };
        {
          const refreshShowcases =
              async function refreshShowcases(): Promise<void> {
                setLoadingShowcases(true);
                setShowcasesError("");
                await loadShowcases();
              },
            applyInitialShowcasesLoad = useEffectEvent(
              (result: ShowcasesLoad) => {
                applyShowcasesLoad(result);
              },
            );

          useEffect(() => {
            let isActive = true;

            void requestShowcases().then((result) => {
              if (!isActive) {
                return;
              }

              applyInitialShowcasesLoad(result);
              setLoadingShowcases(false);
            });

            return (): void => {
              isActive = false;
            };
          }, []);

          return {
            loadingShowcases,
            refreshShowcases,
            setShowcases,
            showcases,
            showcasesError,
          };
        }
      }
    }
  },
  showcaseCreation = function showcaseCreation(
    setShowcases: Dispatch<SetStateAction<readonly DomainTypes.Showcase[]>>,
  ) {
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
  // Reconcile the list from a single server row after a mutation, rather than
  // Refetching every showcase. A full refresh flips `loadingShowcases`, which
  // Would blank the sidebar and the screen mid-edit.
  showcaseRowApplier = function showcaseRowApplier(
    setShowcases: Dispatch<SetStateAction<readonly DomainTypes.Showcase[]>>,
  ) {
    return function applyShowcaseRow(
      updatedShowcase: DomainTypes.Showcase | undefined,
    ): void {
      if (!updatedShowcase) {
        return;
      }

      setShowcases((current) => {
        const returnValue = current.map((showcase) => {
          if (showcase.id === updatedShowcase.id) {
            return { ...showcase, ...updatedShowcase };
          }
          return showcase;
        });
        return returnValue;
      });
    };
  },
  showcaseRenamer = function showcaseRenamer(
    applyShowcaseRow: (
      updatedShowcase: DomainTypes.Showcase | undefined,
    ) => void,
  ) {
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
    setShowcases: Dispatch<SetStateAction<readonly DomainTypes.Showcase[]>>,
  ) {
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
  // Deleting hands back the showcase that follows in display order so the
  // Caller can open it; when the deleted showcase was last, there is none and
  // The caller falls back to the collections home.
  showcaseDelete = function showcaseDelete({
    setShowcases,
    showcases,
  }: ShowcaseDeleteOptions) {
    return async function deleteShowcase(
      showcaseId: number,
    ): Promise<{ nextShowcaseId: number | undefined }> {
      const index = showcases.findIndex(
          (showcase) => showcase.id === showcaseId,
        ),
        nextShowcase =
          (showcases[index + 1] as DomainTypes.Showcase | undefined) ??
          undefined;

      await deleteShowcaseRequest(showcaseId);
      setShowcases((current) =>
        current.filter((showcase) => showcase.id !== showcaseId),
      );

      return { nextShowcaseId: nextShowcase?.id ?? undefined };
    };
  },
  // The workspace's showcases, shared by the sidebar (the showcase list) and the
  // Showcase screens. It follows the collections provider: load once on mount,
  // Then reconcile from a single server row after a mutation instead of
  // Refetching the whole list.
  ShowcasesProvider = function ShowcasesProvider({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    const {
        loadingShowcases,
        refreshShowcases,
        setShowcases,
        showcases,
        showcasesError,
      } = useShowcaseListState(),
      handleCreateShowcase = showcaseCreation(setShowcases),
      applyShowcaseRow = showcaseRowApplier(setShowcases),
      handleRenameShowcase = showcaseRenamer(applyShowcaseRow),
      handleReorderShowcases = showcaseReorder(setShowcases),
      handleDeleteShowcase = showcaseDelete({ setShowcases, showcases }),
      value: ShowcasesContextValue = {
        createShowcase: handleCreateShowcase,
        deleteShowcase: handleDeleteShowcase,
        loadingShowcases,
        refreshShowcases,
        renameShowcase: handleRenameShowcase,
        reorderShowcases: handleReorderShowcases,
        showcases,
        showcasesError,
      };

    return (
      <ShowcasesContext.Provider value={value}>
        {children}
      </ShowcasesContext.Provider>
    );
  },
  useShowcases = function useShowcases(): ShowcasesContextValue {
    const context = useContext(ShowcasesContext);

    if (!context) {
      throw new Error("useShowcases must be used inside ShowcasesProvider.");
    }

    return context;
  },
  showcasesModule = {
    ShowcasesProvider,
    useShowcases,
  };

type ShowcasesLoad =
  | { readonly ok: true; readonly showcases: readonly DomainTypes.Showcase[] }
  | { readonly ok: false; readonly error: unknown };

export default showcasesModule;
