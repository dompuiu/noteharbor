import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  createShowcase as createShowcaseRequest,
  deleteShowcase as deleteShowcaseRequest,
  getShowcases,
  renameShowcase as renameShowcaseRequest,
  reorderShowcases as reorderShowcasesRequest,
} from "./api";
import type { Showcase } from "../types/domain";

export interface ShowcasesContextValue {
  showcases: Showcase[];
  loadingShowcases: boolean;
  showcasesError: string;
  createShowcase: (name?: string) => Promise<Showcase>;
  deleteShowcase: (
    showcaseId: number,
  ) => Promise<{ nextShowcaseId: number | null }>;
  refreshShowcases: () => Promise<void>;
  renameShowcase: (showcaseId: number, name: string) => Promise<Showcase>;
  reorderShowcases: (ids: number[]) => Promise<Showcase[]>;
}

const ShowcasesContext = createContext<ShowcasesContextValue | null>(null);

function showcaseErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// The workspace's showcases, shared by the sidebar (the showcase list) and the
// showcase screens. It follows the collections provider: load once on mount,
// then reconcile from a single server row after a mutation instead of
// refetching the whole list.
function ShowcasesProvider({ children }: { children: ReactNode }) {
  const [showcases, setShowcases] = useState<Showcase[]>([]);
  const [loadingShowcases, setLoadingShowcases] = useState(true);
  const [showcasesError, setShowcasesError] = useState("");

  async function refreshShowcases(): Promise<void> {
    setLoadingShowcases(true);
    setShowcasesError("");

    try {
      const payload = await getShowcases();
      setShowcases((payload.showcases as typeof showcases | undefined) ?? []);
    } catch (error) {
      setShowcasesError(showcaseErrorMessage(error));
    } finally {
      setLoadingShowcases(false);
    }
  }

  useEffect(() => {
    void refreshShowcases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateShowcase(name?: string): Promise<Showcase> {
    const payload = await createShowcaseRequest(name);
    const createdShowcase = payload.showcase as Showcase | undefined;

    if (createdShowcase) {
      // A new showcase has the highest display_order, so it appends.
      setShowcases((current) => [...current, createdShowcase]);
    }

    return createdShowcase!;
  }

  // Reconcile the list from a single server row after a mutation, rather than
  // refetching every showcase. A full refresh flips `loadingShowcases`, which
  // would blank the sidebar and the screen mid-edit.
  function applyShowcaseRow(
    updatedShowcase: Showcase | null | undefined,
  ): void {
    if (!updatedShowcase) {
      return;
    }

    setShowcases((current) =>
      current.map((showcase) =>
        showcase.id === updatedShowcase.id
          ? { ...showcase, ...updatedShowcase }
          : showcase,
      ),
    );
  }

  async function handleRenameShowcase(
    showcaseId: number,
    name: string,
  ): Promise<Showcase> {
    const payload = await renameShowcaseRequest(showcaseId, name);
    applyShowcaseRow(payload.showcase);
    return payload.showcase;
  }

  async function handleReorderShowcases(ids: number[]): Promise<Showcase[]> {
    const payload = await reorderShowcasesRequest(ids);
    const nextShowcases =
      (payload.showcases as typeof showcases | undefined) ?? [];
    // Apply the server's order directly instead of refetching: a reorder is
    // not a load, and flipping the loading flag would blank the list mid-drag.
    setShowcases(nextShowcases);
    return nextShowcases;
  }

  // Deleting hands back the showcase that follows in display order so the
  // caller can open it; when the deleted showcase was last, there is none and
  // the caller falls back to the collections home.
  async function handleDeleteShowcase(
    showcaseId: number,
  ): Promise<{ nextShowcaseId: number | null }> {
    const index = showcases.findIndex((showcase) => showcase.id === showcaseId);
    const nextShowcase = (showcases[index + 1] as Showcase | undefined) ?? null;

    await deleteShowcaseRequest(showcaseId);
    setShowcases((current) =>
      current.filter((showcase) => showcase.id !== showcaseId),
    );

    return { nextShowcaseId: nextShowcase?.id ?? null };
  }

  const value = useMemo<ShowcasesContextValue>(
    () => ({
      showcases,
      loadingShowcases,
      showcasesError,
      createShowcase: handleCreateShowcase,
      deleteShowcase: handleDeleteShowcase,
      refreshShowcases,
      renameShowcase: handleRenameShowcase,
      reorderShowcases: handleReorderShowcases,
    }),
    // The handlers close over the state above, so keying the value on that
    // state keeps the context stable when nothing has changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [showcases, loadingShowcases, showcasesError],
  );

  return (
    <ShowcasesContext.Provider value={value}>
      {children}
    </ShowcasesContext.Provider>
  );
}

function useShowcases(): ShowcasesContextValue {
  const context = useContext(ShowcasesContext);

  if (!context) {
    throw new Error("useShowcases must be used inside ShowcasesProvider.");
  }

  return context;
}

export { ShowcasesProvider, useShowcases };
