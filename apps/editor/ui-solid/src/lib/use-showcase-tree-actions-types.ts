/* oxlint-disable eslint/capitalized-comments, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The use-showcase-tree-actions-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { Setter } from "solid-js";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";

interface ShowcaseTreeActionsContext {
  readonly nodesReference: LockedReferenceObject<
    readonly DomainTypes.ShowcaseNode[]
  >;
  readonly refreshShowcases: (() => Promise<void>) | undefined;
  readonly setActionError: Setter<string>;
  readonly setCategories: Setter<readonly DomainTypes.Category[]>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
  readonly showcaseId: number;
  /* jscpd:ignore-start */
  readonly toastHost: UiTypes.ToastHandle | undefined;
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
/* jscpd:ignore-end */
