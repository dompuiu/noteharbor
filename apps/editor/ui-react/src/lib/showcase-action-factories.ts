import type { AddTarget, CardFilter, NameDialogState } from "./showcase-screen";
import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type { NavigateFunction } from "react-router-dom";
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
    parentId: number | undefined,
    afterId: number | undefined,
    created: readonly DomainTypes.ShowcaseNode[],
  ) => Promise<void>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setAnnouncement: Dispatch<SetStateAction<string>>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
}

interface ShowcaseActionsDialogs {
  readonly addTarget: AddTarget | undefined;
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly replaceNodeId: number | undefined;
  readonly setReplaceNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly setSiblingTrayNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly siblingTrayNodeId: number | undefined;
}

interface ShowcaseActionFactoryOptions {
  readonly showcaseId: number;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly refreshShowcases?: () => Promise<void>;
  readonly confirm: (options: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tree: ShowcaseActionsTree;
  readonly dialogs: ShowcaseActionsDialogs;
  readonly urlDrillIds: readonly number[];
  readonly displayNode: DomainTypes.ShowcaseNode | undefined;
  readonly loading: boolean;
  readonly cardFilter: CardFilter;
}

interface ShowcaseActionFactoryContext {
  readonly navigate: NavigateFunction;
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

type ShowcaseItemActionBaseOptions = Pick<
  ShowcaseItemActionsOptions,
  | "confirm"
  | "displayNode"
  | "duplicateSourceId"
  | "editShellId"
  | "navigate"
  | "nodesRef"
  | "refreshCategoryPool"
  | "refreshShowcasesQuietly"
>;

type ShowcaseItemActionDisplayOptions = Pick<
  ShowcaseItemActionsOptions,
  | "replaceServerNode"
  | "reportActionError"
  | "setActionError"
  | "setNodes"
  | "showcases"
  | "toastHost"
  | "urlDrillIds"
>;

const createCategoryActionsForContext =
    function createCategoryActionsForContext(
      context: ShowcaseActionFactoryContext,
    ): ReturnType<typeof createShowcaseCategoryActions> {
      const { dialogs, tree } = context.options;
      return createShowcaseCategoryActions({
        categories: tree.categories,
        nameDialog: dialogs.nameDialog,
        nodes: tree.nodes,
        nodesRef: tree.nodesRef,
        refreshCategoryPool: tree.refreshCategoryPool,
        refreshShowcasesQuietly: context.refreshShowcasesQuietly,
        replaceServerNode: tree.replaceServerNode,
        reportActionError: tree.reportActionError,
        setActionError: tree.setActionError,
        setNodes: tree.setNodes,
        showcaseId: context.options.showcaseId,
      });
    },
  createMoveActionsForContext = function createMoveActionsForContext(
    context: ShowcaseActionFactoryContext,
  ): ReturnType<typeof createShowcaseMoveActions> {
    const { tree } = context.options;
    return createShowcaseMoveActions({
      nodesRef: tree.nodesRef,
      reportActionError: tree.reportActionError,
      sectionRef: context.options.sectionRef,
      setActionError: tree.setActionError,
      setAnnouncement: tree.setAnnouncement,
      setNodes: tree.setNodes,
      toastHost: context.options.toastHost,
    });
  },
  createAddsActionsForContext = function createAddsActionsForContext(
    context: ShowcaseActionFactoryContext,
  ): ReturnType<typeof createShowcaseAddsActions> {
    const { dialogs, tree } = context.options;
    return createShowcaseAddsActions({
      addTarget: dialogs.addTarget,
      placeCreated: tree.placeCreated,
      reportActionError: tree.reportActionError,
      setActionError: tree.setActionError,
      showcaseId: context.options.showcaseId,
    });
  },
  createItemActionBaseOptions = function createItemActionBaseOptions(
    context: ShowcaseActionFactoryContext,
  ): ShowcaseItemActionBaseOptions {
    const { dialogs, tree } = context.options;
    return {
      confirm: context.options.confirm,
      displayNode: context.options.displayNode,
      duplicateSourceId: dialogs.duplicateSourceId,
      editShellId: dialogs.editShellId,
      navigate: context.navigate,
      nodesRef: tree.nodesRef,
      refreshCategoryPool: tree.refreshCategoryPool,
      refreshShowcasesQuietly: context.refreshShowcasesQuietly,
    };
  },
  createItemActionDisplayOptions = function createItemActionDisplayOptions(
    context: ShowcaseActionFactoryContext,
  ): ShowcaseItemActionDisplayOptions {
    const { tree } = context.options;
    return {
      replaceServerNode: tree.replaceServerNode,
      reportActionError: tree.reportActionError,
      setActionError: tree.setActionError,
      setNodes: tree.setNodes,
      showcases: context.options.showcases,
      toastHost: context.options.toastHost,
      urlDrillIds: context.options.urlDrillIds,
    };
  },
  createItemActionOptions = function createItemActionOptions(
    context: ShowcaseActionFactoryContext,
  ): ShowcaseItemActionsOptions {
    return {
      ...createItemActionBaseOptions(context),
      ...createItemActionDisplayOptions(context),
    };
  },
  createItemActionsForContext = function createItemActionsForContext(
    context: ShowcaseActionFactoryContext,
  ): ReturnType<typeof createShowcaseItemActions> {
    return createShowcaseItemActions(createItemActionOptions(context));
  },
  createNoteActionsForContext = function createNoteActionsForContext(
    context: ShowcaseActionFactoryContext,
  ): ReturnType<typeof createShowcaseNoteActions> {
    const { dialogs, tree } = context.options;
    return createShowcaseNoteActions({
      nodesRef: tree.nodesRef,
      refreshShowcasesQuietly: context.refreshShowcasesQuietly,
      replaceNodeId: dialogs.replaceNodeId,
      replaceServerNode: tree.replaceServerNode,
      reportActionError: tree.reportActionError,
      setActionError: tree.setActionError,
      setNodes: tree.setNodes,
      setReplaceNodeId: dialogs.setReplaceNodeId,
      setSiblingTrayNodeId: dialogs.setSiblingTrayNodeId,
      showcaseId: context.options.showcaseId,
      siblingTrayNodeId: dialogs.siblingTrayNodeId,
      toastHost: context.options.toastHost,
    });
  },
  createOwnershipActionsForContext = function createOwnershipActionsForContext(
    context: ShowcaseActionFactoryContext,
  ): ReturnType<typeof createShowcaseOwnershipActions> {
    return createShowcaseOwnershipActions({
      nodes: context.options.tree.nodes,
      refreshShowcasesQuietly: context.refreshShowcasesQuietly,
      setNodes: context.options.tree.setNodes,
      toastHost: context.options.toastHost,
    });
  },
  createShowcaseActionGroups = function createShowcaseActionGroups(
    options: ShowcaseActionFactoryOptions,
    navigate: NavigateFunction,
    refreshShowcasesQuietly: () => Promise<void>,
  ): ShowcaseActionGroups {
    const context: ShowcaseActionFactoryContext = {
      navigate,
      options,
      refreshShowcasesQuietly,
    };
    return {
      adds: createAddsActionsForContext(context),
      categories: createCategoryActionsForContext(context),
      items: createItemActionsForContext(context),
      moves: createMoveActionsForContext(context),
      notes: createNoteActionsForContext(context),
      ownership: createOwnershipActionsForContext(context),
    };
  },
  showcaseActionFactoriesModule = {
    createShowcaseActionGroups,
  };

export default showcaseActionFactoriesModule;
