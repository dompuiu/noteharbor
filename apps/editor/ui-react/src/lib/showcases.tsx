import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import type { Showcase } from "../types/domain";
import apiModule from "./api";

interface ShowcasesContextValue {
  showcases: Showcase[];
  loadingShowcases: boolean;
  showcasesError: string;
  createShowcase: (name?: string) => Promise<Showcase>;
  deleteShowcase: (
    showcaseId: number,
  ) => Promise<{ nextShowcaseId: number | undefined }>;
  refreshShowcases: () => Promise<void>;
  renameShowcase: (showcaseId: number, name: string) => Promise<Showcase>;
  reorderShowcases: (ids: number[]) => Promise<Showcase[]>;
}

interface ShowcaseDeleteOptions {
  setShowcases: Dispatch<SetStateAction<Showcase[]>>;
  showcases: Showcase[];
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
  requestShowcases = function requestShowcases(): Promise<ShowcasesLoad> {
    return getShowcases().then(
      (payload) => ({
        ok: true,
        showcases: (payload.showcases as Showcase[] | undefined) ?? [],
      }),
      (error: unknown) => ({ error, ok: false }),
    );
  },
  showcaseErrorMessage = function showcaseErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  },
  useShowcaseListState = function useShowcaseListState() {
    const [showcases, setShowcases] = useState<Showcase[]>([]),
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
            let active = true;

            void requestShowcases().then((result) => {
              if (!active) {
                return;
              }

              applyInitialShowcasesLoad(result);
              setLoadingShowcases(false);
            });

            return () => {
              active = false;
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
    setShowcases: Dispatch<SetStateAction<Showcase[]>>,
  ) {
    return async function createShowcase(name?: string): Promise<Showcase> {
      const payload = await createShowcaseRequest(name),
        createdShowcase = payload.showcase as Showcase | undefined;

      if (createdShowcase) {
        // A new showcase has the highest `display_order`, so it appends.
        setShowcases((current) => [...current, createdShowcase]);
      }

      return createdShowcase!;
    };
  },
  // Reconcile the list from a single server row after a mutation, rather than
  // Refetching every showcase. A full refresh flips `loadingShowcases`, which
  // Would blank the sidebar and the screen mid-edit.
  showcaseRowApplier = function showcaseRowApplier(
    setShowcases: Dispatch<SetStateAction<Showcase[]>>,
  ) {
    return function applyShowcaseRow(
      updatedShowcase: Showcase | undefined,
    ): void {
      if (!updatedShowcase) {
        return;
      }

      setShowcases((current) =>
        current.map((showcase) => {
          if (showcase.id === updatedShowcase.id) {
            return { ...showcase, ...updatedShowcase };
          }
          return showcase;
        }),
      );
    };
  },
  showcaseRenamer = function showcaseRenamer(
    applyShowcaseRow: (updatedShowcase: Showcase | undefined) => void,
  ) {
    return async function renameShowcase(
      showcaseId: number,
      name: string,
    ): Promise<Showcase> {
      const payload = await renameShowcaseRequest(showcaseId, name);
      applyShowcaseRow(payload.showcase);
      return payload.showcase;
    };
  },
  showcaseReorder = function showcaseReorder(
    setShowcases: Dispatch<SetStateAction<Showcase[]>>,
  ) {
    return async function reorderShowcases(ids: number[]): Promise<Showcase[]> {
      const payload = await reorderShowcasesRequest(ids),
        nextShowcases = (payload.showcases as Showcase[] | undefined) ?? [];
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
          (showcases[index + 1] as Showcase | undefined) ?? undefined;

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
    children: ReactNode;
  }) {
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
  | { ok: true; showcases: Showcase[] }
  | { ok: false; error: unknown };

export default showcasesModule;
