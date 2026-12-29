/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/max-params, eslint/sort-imports, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments, typescript/no-unsafe-type-assertion -- The showcase-action-factories module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { Setter } from "solid-js";
import type { AddTarget, CardFilter, NameDialogState } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import type { Navigator } from "@solidjs/router";
import type UiTypes from "../types/ui";
import createShowcaseAddsActions from "./showcase-action-adds";
import createShowcaseCategoryActions from "./showcase-action-categories";
import createShowcaseItemActions from "./showcase-action-items";
import createShowcaseMoveActions from "./showcase-action-moves";
import createShowcaseNoteActions from "./showcase-action-notes";
import createShowcaseOwnershipActions from "./showcase-action-ownership";

interface ShowcaseActionsTree {
  readonly categories: readonly DomainTypes.Category[];
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly placeCreated: (
    parentIdSolid: number | undefined,
    afterIdSolid: number | undefined,
    createdSolid: readonly DomainTypes.ShowcaseNode[],
  ) => Promise<void>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly replaceServerNode: (updatedSolid: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (
    errorSolid: unknown,
    fallbackSolid: string,
  ) => void;
  readonly setActionError: Setter<string>;
  readonly setAnnouncement: Setter<string>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
}

interface ShowcaseActionsDialogs {
  readonly addTarget: AddTarget | undefined;
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly replaceNodeId: number | undefined;
  readonly setReplaceNodeId: Setter<number | undefined>;
  readonly setSiblingTrayNodeId: Setter<number | undefined>;
  readonly siblingTrayNodeId: number | undefined;
}

interface ShowcaseActionFactoryOptions {
  readonly showcaseId: number;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly refreshShowcases?: () => Promise<void>;
  readonly confirm: (optionsSolid: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly toastHost: UiTypes.ToastHandle | undefined;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tree: ShowcaseActionsTree;
  readonly dialogs: ShowcaseActionsDialogs;
  readonly urlDrillIds: readonly number[];
  readonly displayNode: DomainTypes.ShowcaseNode | undefined;
  readonly loading: boolean;
  readonly cardFilter: CardFilter;
}

interface ShowcaseActionFactoryContext {
  readonly location: {
    readonly hash: string;
    readonly pathname: string;
    readonly search: string;
  };
  /* jscpd:ignore-start */
  readonly navigate: Navigator;
  readonly options: ShowcaseActionFactoryOptions;
  readonly refreshShowcasesQuietly: () => Promise<void>;
}

interface ShowcaseActionGroups {
  readonly adds: Readonly<ReturnType<typeof createShowcaseAddsActions>>;
  readonly categories: Readonly<
    ReturnType<typeof createShowcaseCategoryActions>
  >;
  readonly items: Readonly<ReturnType<typeof createShowcaseItemActions>>;
  readonly moves: Readonly<ReturnType<typeof createShowcaseMoveActions>>;
  readonly notes: Readonly<ReturnType<typeof createShowcaseNoteActions>>;
  readonly ownership: Readonly<
    ReturnType<typeof createShowcaseOwnershipActions>
  >;
}

type ShowcaseItemActionsOptions = Parameters<
  typeof createShowcaseItemActions
>[0];
/* jscpd:ignore-end */

interface ShowcaseTreeActionGetters {
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly refreshShowcasesQuietly: () => Promise<void>;
  readonly replaceServerNode: (updatedSolid: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (
    errorSolid: unknown,
    fallbackSolid: string,
  ) => void;
  readonly setActionError: Setter<string>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
}

const treeActionGettersSolid = function treeActionGettersSolid(
    contextSolid: ShowcaseActionFactoryContext,
  ): ShowcaseTreeActionGetters {
    return {
      get nodesRef() {
        return contextSolid.options.tree.nodesRef;
      },
      get refreshCategoryPool() {
        return contextSolid.options.tree.refreshCategoryPool;
      },
      get refreshShowcasesQuietly() {
        return contextSolid.refreshShowcasesQuietly;
      },
      get replaceServerNode() {
        return contextSolid.options.tree.replaceServerNode;
      },
      get reportActionError() {
        return contextSolid.options.tree.reportActionError;
      },
      get setActionError() {
        return contextSolid.options.tree.setActionError;
      },
      get setNodes() {
        return contextSolid.options.tree.setNodes;
      },
    };
  },
  mergeGettersSolid = function mergeGettersSolid<
    T extends object,
    K extends object,
  >(base: T, extension: K): T & K {
    return Object.defineProperties(
      {},
      {
        ...Object.getOwnPropertyDescriptors(base),
        ...Object.getOwnPropertyDescriptors(extension),
      },
    ) as T & K;
  },
  createCategoryActionsForContextSolid =
    function createCategoryActionsForContextSolid(
      contextSolid: ShowcaseActionFactoryContext,
    ): ReturnType<typeof createShowcaseCategoryActions> {
      return createShowcaseCategoryActions(
        mergeGettersSolid(treeActionGettersSolid(contextSolid), {
          get categories() {
            return contextSolid.options.tree.categories;
          },
          get nameDialog() {
            return contextSolid.options.dialogs.nameDialog;
          },
          get nodes() {
            return contextSolid.options.tree.nodes;
          },
          get showcaseId() {
            return contextSolid.options.showcaseId;
          },
        }),
      );
    },
  createMoveActionsForContextSolid = function createMoveActionsForContextSolid(
    contextSolid: ShowcaseActionFactoryContext,
  ): ReturnType<typeof createShowcaseMoveActions> {
    return createShowcaseMoveActions({
      get nodesRef() {
        return contextSolid.options.tree.nodesRef;
      },
      get reportActionError() {
        return contextSolid.options.tree.reportActionError;
      },
      get sectionRef() {
        return contextSolid.options.sectionRef;
      },
      get setActionError() {
        return contextSolid.options.tree.setActionError;
      },
      get setAnnouncement() {
        return contextSolid.options.tree.setAnnouncement;
      },
      get setNodes() {
        return contextSolid.options.tree.setNodes;
      },
      get toastHost() {
        return contextSolid.options.toastHost;
      },
    });
  },
  createAddsActionsForContextSolid = function createAddsActionsForContextSolid(
    contextSolid: ShowcaseActionFactoryContext,
  ): ReturnType<typeof createShowcaseAddsActions> {
    return createShowcaseAddsActions({
      get addTarget() {
        return contextSolid.options.dialogs.addTarget;
      },
      get placeCreated() {
        return contextSolid.options.tree.placeCreated;
      },
      get reportActionError() {
        return contextSolid.options.tree.reportActionError;
      },
      get setActionError() {
        return contextSolid.options.tree.setActionError;
      },
      get showcaseId() {
        return contextSolid.options.showcaseId;
      },
    });
  },
  createItemActionOptionsSolid = function createItemActionOptionsSolid(
    contextSolid: ShowcaseActionFactoryContext,
  ): ShowcaseItemActionsOptions {
    return mergeGettersSolid(treeActionGettersSolid(contextSolid), {
      get confirm() {
        return contextSolid.options.confirm;
      },
      get displayNode() {
        return contextSolid.options.displayNode;
      },
      get duplicateSourceId() {
        return contextSolid.options.dialogs.duplicateSourceId;
      },
      get editShellId() {
        return contextSolid.options.dialogs.editShellId;
      },
      get location() {
        return contextSolid.location;
      },
      get navigate() {
        return contextSolid.navigate;
      },
      get showcases() {
        return contextSolid.options.showcases;
      },
      get toastHost() {
        return contextSolid.options.toastHost;
      },
      get urlDrillIds() {
        return contextSolid.options.urlDrillIds;
      },
    });
  },
  createItemActionsForContextSolid = function createItemActionsForContextSolid(
    contextSolid: ShowcaseActionFactoryContext,
  ): ReturnType<typeof createShowcaseItemActions> {
    return createShowcaseItemActions(
      createItemActionOptionsSolid(contextSolid),
    );
  },
  createNoteActionsForContextSolid = function createNoteActionsForContextSolid(
    contextSolid: ShowcaseActionFactoryContext,
  ): ReturnType<typeof createShowcaseNoteActions> {
    return createShowcaseNoteActions({
      get nodesRef() {
        return contextSolid.options.tree.nodesRef;
      },
      get refreshShowcasesQuietly() {
        return contextSolid.refreshShowcasesQuietly;
      },
      get replaceNodeId() {
        return contextSolid.options.dialogs.replaceNodeId;
      },
      get replaceServerNode() {
        return contextSolid.options.tree.replaceServerNode;
      },
      get reportActionError() {
        return contextSolid.options.tree.reportActionError;
      },
      get setActionError() {
        return contextSolid.options.tree.setActionError;
      },
      get setNodes() {
        return contextSolid.options.tree.setNodes;
      },
      get setReplaceNodeId() {
        return contextSolid.options.dialogs.setReplaceNodeId;
      },
      get setSiblingTrayNodeId() {
        return contextSolid.options.dialogs.setSiblingTrayNodeId;
      },
      get showcaseId() {
        return contextSolid.options.showcaseId;
      },
      get siblingTrayNodeId() {
        return contextSolid.options.dialogs.siblingTrayNodeId;
      },
      get toastHost() {
        return contextSolid.options.toastHost;
      },
    });
  },
  createOwnershipActionsForContextSolid =
    function createOwnershipActionsForContextSolid(
      contextSolid: ShowcaseActionFactoryContext,
    ): ReturnType<typeof createShowcaseOwnershipActions> {
      return createShowcaseOwnershipActions({
        get nodes() {
          return contextSolid.options.tree.nodes;
        },
        get refreshShowcasesQuietly() {
          return contextSolid.refreshShowcasesQuietly;
        },
        get setNodes() {
          return contextSolid.options.tree.setNodes;
        },
        get toastHost() {
          return contextSolid.options.toastHost;
        },
      });
    },
  createShowcaseActionGroupsSolid = function createShowcaseActionGroupsSolid(
    optionsSolid: ShowcaseActionFactoryOptions,
    navigateSolid: Navigator,
    locationSolid: {
      readonly hash: string;
      readonly pathname: string;
      readonly search: string;
    },
    refreshShowcasesQuietlySolid: () => Promise<void>,
  ): ShowcaseActionGroups {
    const contextSolid: ShowcaseActionFactoryContext = {
      location: locationSolid,
      navigate: navigateSolid,
      options: optionsSolid,
      refreshShowcasesQuietly: refreshShowcasesQuietlySolid,
    };
    return {
      adds: createAddsActionsForContextSolid(contextSolid),
      categories: createCategoryActionsForContextSolid(contextSolid),
      items: createItemActionsForContextSolid(contextSolid),
      moves: createMoveActionsForContextSolid(contextSolid),
      notes: createNoteActionsForContextSolid(contextSolid),
      ownership: createOwnershipActionsForContextSolid(contextSolid),
    };
  },
  showcaseActionFactoriesModuleSolid = {
    createShowcaseActionGroups: createShowcaseActionGroupsSolid,
  };

export default showcaseActionFactoriesModuleSolid;
