"use no memo";

import { type JSX, createContext, useContext } from "react";
import type DomainTypes from "../types/domain";
import showcasesStateModule from "./showcases-state";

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

const { useShowcaseHandlers, useShowcaseListState } = showcasesStateModule,
  ShowcasesContext = createContext<ShowcasesContextValue | undefined>(
    undefined,
  ),
  // The workspace's showcases, shared by the sidebar (the showcase list) and the
  // Showcase screens. It follows the collections provider: load once on mount,
  // Then reconcile from a single server row after a mutation instead of
  // Refetching the whole list.
  ShowcasesProvider = function ShowcasesProvider(properties: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    const state = useShowcaseListState(),
      handlers = useShowcaseHandlers(state.showcases, state.setShowcases),
      value: ShowcasesContextValue = {
        ...handlers,
        loadingShowcases: state.loadingShowcases,
        refreshShowcases: state.refreshShowcases,
        showcases: state.showcases,
        showcasesError: state.showcasesError,
      };
    return (
      <ShowcasesContext.Provider value={value}>
        {properties.children}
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

export default showcasesModule;
