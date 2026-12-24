import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";

interface ShowcaseTreeActionsContext {
  readonly nodesReference: LockedReferenceObject<
    readonly DomainTypes.ShowcaseNode[]
  >;
  readonly refreshShowcases: (() => Promise<void>) | undefined;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setCategories: Dispatch<
    SetStateAction<readonly DomainTypes.Category[]>
  >;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
  readonly showcaseId: number;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface ShowcaseTreeActions {
  readonly handleDeleteSuggestion: (
    category: DomainTypes.Category,
  ) => Promise<void>;
  readonly placeCreated: (
    parentId: number | undefined,
    afterId: number | undefined,
    created: readonly DomainTypes.ShowcaseNode[],
  ) => Promise<void>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
}

export default interface ShowcaseTreeActionTypes {
  readonly ShowcaseTreeActions: ShowcaseTreeActions;
  readonly ShowcaseTreeActionsContext: ShowcaseTreeActionsContext;
}
