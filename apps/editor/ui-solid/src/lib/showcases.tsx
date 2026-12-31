/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Provider factory composes its store, loader, and mutation helpers; Solid store drafts are mutable by contract. */
import { createContext, createStore, onSettled, useContext } from "solid-js";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import apiModule from "./api";
import errorMessage from "./error-message";

interface ShowcasesContextValue {
  readonly createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
  readonly deleteShowcase: (
    showcaseId: number,
  ) => Promise<{ nextShowcaseId: number | undefined }>;
  readonly loadingShowcases: boolean;
  readonly refreshShowcases: () => Promise<void>;
  readonly renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
  readonly reorderShowcases: (
    ids: readonly number[],
  ) => Promise<readonly DomainTypes.Showcase[]>;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly showcasesError: string;
}

interface ShowcasesState {
  loadingShowcases: boolean;
  showcases: DomainTypes.Showcase[];
  showcasesError: string;
}

type ShowcasesLoad =
  | { readonly ok: true; readonly showcases: readonly DomainTypes.Showcase[] }
  | { readonly ok: false; readonly error: unknown };

const {
    createShowcase: createShowcaseRequest,
    deleteShowcase: deleteShowcaseRequest,
    getShowcases,
    renameShowcase: renameShowcaseRequest,
    reorderShowcases: reorderShowcasesRequest,
  } = apiModule,
  MISSING_SHOWCASES = Symbol("missing-showcases"),
  ShowcasesContext = createContext<
    ShowcasesContextValue | typeof MISSING_SHOWCASES
  >(MISSING_SHOWCASES),
  requestShowcases = async function requestShowcases(): Promise<ShowcasesLoad> {
    try {
      const payload = await getShowcases();
      return { ok: true, showcases: payload.showcases };
    } catch (error) {
      return { error, ok: false };
    }
  },
  replaceShowcaseRow = function replaceShowcaseRow(
    showcases: readonly DomainTypes.Showcase[],
    updatedShowcase: DomainTypes.Showcase,
  ): DomainTypes.Showcase[] {
    return showcases.map((showcase) => {
      if (showcase.id === updatedShowcase.id) {
        return { ...showcase, ...updatedShowcase };
      }
      return showcase;
    });
  },
  createShowcasesValue =
    function createShowcasesValue(): ShowcasesContextValue {
      const [state, setState] = createStore<ShowcasesState>({
          loadingShowcases: true,
          showcases: [],
          showcasesError: "",
        }),
        applyLoadResult = function applyLoadResult(
          result: ShowcasesLoad,
        ): void {
          if (result.ok) {
            setState((draft) => {
              draft.showcases = [...result.showcases];
            });
            return;
          }
          setState((draft) => {
            draft.showcasesError = errorMessage(result.error);
          });
        },
        refreshShowcases = async function refreshShowcases(): Promise<void> {
          setState((draft) => {
            draft.loadingShowcases = true;
            draft.showcasesError = "";
          });
          const result = await requestShowcases();
          applyLoadResult(result);
          setState((draft) => {
            draft.loadingShowcases = false;
          });
        },
        applyShowcaseRow = function applyShowcaseRow(
          updatedShowcase: DomainTypes.Showcase | undefined,
        ): void {
          if (!updatedShowcase) {
            return;
          }
          setState((draft) => {
            draft.showcases = replaceShowcaseRow(
              draft.showcases,
              updatedShowcase,
            );
          });
        },
        handleCreateShowcase = async function handleCreateShowcase(
          name?: string,
        ): Promise<DomainTypes.Showcase> {
          const payload = await createShowcaseRequest(name),
            createdShowcase = payload.showcase;
          setState((draft) => {
            draft.showcases.push(createdShowcase);
          });
          return createdShowcase;
        },
        handleRenameShowcase = async function handleRenameShowcase(
          showcaseId: number,
          name: string,
        ): Promise<DomainTypes.Showcase> {
          const payload = await renameShowcaseRequest(showcaseId, name);
          applyShowcaseRow(payload.showcase);
          return payload.showcase;
        },
        handleDeleteShowcase = async function handleDeleteShowcase(
          showcaseId: number,
        ): Promise<{ nextShowcaseId: number | undefined }> {
          const index = state.showcases.findIndex(
              (showcase) => showcase.id === showcaseId,
            ),
            nextShowcase = state.showcases.at(index + 1);
          await deleteShowcaseRequest(showcaseId);
          setState((draft) => {
            draft.showcases = draft.showcases.filter(
              (showcase) => showcase.id !== showcaseId,
            );
          });
          return { nextShowcaseId: nextShowcase?.id };
        },
        handleReorderShowcases = async function handleReorderShowcases(
          ids: readonly number[],
        ): Promise<readonly DomainTypes.Showcase[]> {
          const payload = await reorderShowcasesRequest(ids),
            nextShowcases = payload.showcases;
          setState((draft) => {
            draft.showcases = [...nextShowcases];
          });
          return nextShowcases;
        };

      onSettled(() => {
        let isActive = true;
        void requestShowcases().then((result) => {
          if (!isActive) {
            return;
          }
          applyLoadResult(result);
          setState((draft) => {
            draft.loadingShowcases = false;
          });
        });
        return (): void => {
          isActive = false;
        };
      });

      return {
        createShowcase: handleCreateShowcase,
        deleteShowcase: handleDeleteShowcase,
        get loadingShowcases(): boolean {
          return state.loadingShowcases;
        },
        refreshShowcases,
        renameShowcase: handleRenameShowcase,
        reorderShowcases: handleReorderShowcases,
        get showcases(): readonly DomainTypes.Showcase[] {
          return state.showcases;
        },
        get showcasesError(): string {
          return state.showcasesError;
        },
      };
    },
  ShowcasesProvider = function ShowcasesProvider(properties: {
    readonly children?: JSX.Element;
  }): JSX.Element {
    const value = createShowcasesValue();
    return (
      <ShowcasesContext value={value}>{properties.children}</ShowcasesContext>
    );
  },
  useShowcases = function useShowcases(): ShowcasesContextValue {
    const context = useContext(ShowcasesContext);
    if (context === MISSING_SHOWCASES) {
      throw new Error("useShowcases must be used inside ShowcasesProvider.");
    }
    return context;
  },
  showcasesModule = {
    ShowcasesProvider,
    useShowcases,
  };

export default showcasesModule;
