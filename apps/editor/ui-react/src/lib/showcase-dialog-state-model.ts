"use no memo";

import type { AddMode, AddTarget, NameDialogState } from "./showcase-screen";
import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import showcaseDialogHelpersModule from "./showcase-dialog-helpers";
import showcaseDialogStateStoreModule from "./showcase-dialog-state-store";
import showcaseTreeModule from "./showcase-tree";

interface ShowcaseDialogStateContext {
  readonly addTarget: AddTarget | undefined;
  readonly duplicateReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly moveTargetId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly onDeleteSuggestion: (
    category: DomainTypes.Category,
  ) => Promise<void>;
  readonly replaceNodeId: number | undefined;
  readonly setAddTarget: Dispatch<SetStateAction<AddTarget | undefined>>;
  readonly setDuplicateSourceId: Dispatch<SetStateAction<number | undefined>>;
  readonly setEditShellId: Dispatch<SetStateAction<number | undefined>>;
  readonly setMoveTargetId: Dispatch<SetStateAction<number | undefined>>;
  readonly setNameDialog: Dispatch<SetStateAction<NameDialogState | undefined>>;
  readonly setReplaceNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly setSiblingTrayNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly siblingTrayNodeId: number | undefined;
  readonly siblingTrayReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
}

interface ShowcaseDialogStateGroupOne {
  readonly addAfter: AddAfterHandler;
  readonly addTarget: AddTarget | undefined;
  readonly browseAllSiblings: (node: DomainTypes.ShowcaseNode) => void;
  readonly closeDuplicate: () => void;
  readonly closeSiblingTray: () => void;
  readonly duplicateReturnNodeIdRef: LockedReferenceObject<number | undefined>;
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly moveTargetId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly openAdd: OpenAddHandler;
  readonly openAddCategory: () => void;
  readonly openDuplicate: (node: DomainTypes.ShowcaseNode) => void;
}

interface ShowcaseDialogStateGroupTwo {
  readonly openRename: (node: DomainTypes.ShowcaseNode) => void;
  readonly openReplaceFinder: (node: DomainTypes.ShowcaseNode) => void;
  readonly openSiblingTray: (
    node: DomainTypes.ShowcaseNode | undefined,
  ) => void;
  readonly replaceNodeId: number | undefined;
  readonly setAddTarget: Dispatch<SetStateAction<AddTarget | undefined>>;
  readonly setEditShellId: Dispatch<SetStateAction<number | undefined>>;
  readonly setMoveTargetId: Dispatch<SetStateAction<number | undefined>>;
  readonly setNameDialog: Dispatch<SetStateAction<NameDialogState | undefined>>;
  readonly setReplaceNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly setSiblingTrayNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly siblingTrayNodeId: number | undefined;
  readonly siblingTrayReturnNodeIdRef: LockedReferenceObject<
    number | undefined
  >;
}

interface OpenAddRequest {
  readonly afterId: number | undefined;
  readonly mode: AddMode;
  readonly parent: DomainTypes.ShowcaseNode | undefined;
}

interface DialogActionsGroupOne {
  readonly addAfter: AddAfterHandler;
  readonly browseAllSiblings: (node: DomainTypes.ShowcaseNode) => void;
  readonly closeDuplicate: () => void;
  readonly closeSiblingTray: () => void;
  readonly openAdd: OpenAddHandler;
  readonly openAddCategory: () => void;
  readonly openDuplicate: (node: DomainTypes.ShowcaseNode) => void;
}

interface DialogActionsGroupTwo {
  readonly openRename: (node: DomainTypes.ShowcaseNode) => void;
  readonly openReplaceFinder: (node: DomainTypes.ShowcaseNode) => void;
  readonly openSiblingTray: (
    node: DomainTypes.ShowcaseNode | undefined,
  ) => void;
}

type OpenAddHandler = (
  parent: DomainTypes.ShowcaseNode | undefined,
  afterId?: number,
  mode?: AddMode,
) => void;

type AddAfterTargetHandler = (
  parent: DomainTypes.ShowcaseNode | undefined,
  node?: DomainTypes.ShowcaseNode,
) => void;

type AddAfterHandler = (mode: AddMode) => AddAfterTargetHandler;

const {
    useShowcaseAddState,
    useShowcaseDuplicateState,
    useShowcaseNameState,
    useShowcaseSiblingState,
  } = showcaseDialogStateStoreModule,
  { ADD_CATEGORY_DIALOG, resolveRenameDialog } = showcaseDialogHelpersModule,
  { isNoteNode } = showcaseTreeModule,
  showAddDialog = function showAddDialog(
    context: ShowcaseDialogStateContext,
    request: OpenAddRequest,
  ): void {
    if (!request.parent) {
      return;
    }
    context.setAddTarget({
      afterId: request.afterId,
      mode: request.mode,
      parent: request.parent,
    });
  },
  createOpenAddHandler = function createOpenAddHandler(
    context: ShowcaseDialogStateContext,
  ): OpenAddHandler {
    return function openAdd(
      parent: DomainTypes.ShowcaseNode | undefined,
      afterId?: number,
      mode: AddMode = "notes",
    ): void {
      showAddDialog(context, { afterId, mode, parent });
    };
  },
  createAddAfterHandler = function createAddAfterHandler(
    context: ShowcaseDialogStateContext,
  ): AddAfterHandler {
    return function addAfter(mode: AddMode): AddAfterTargetHandler {
      return function handleAddAfter(
        parent: DomainTypes.ShowcaseNode | undefined,
        node?: DomainTypes.ShowcaseNode,
      ): void {
        showAddDialog(context, { afterId: node?.id, mode, parent });
      };
    };
  },
  openAddCategoryAction = function openAddCategoryAction(
    context: ShowcaseDialogStateContext,
  ): void {
    context.setNameDialog({
      ...ADD_CATEGORY_DIALOG,
      kind: "add-category",
      onDeleteSuggestion: context.onDeleteSuggestion,
    });
  },
  openRenameAction = function openRenameAction(
    context: ShowcaseDialogStateContext,
    node: DomainTypes.ShowcaseNode,
  ): void {
    context.setNameDialog(resolveRenameDialog(node));
  },
  openDuplicateAction = function openDuplicateAction(
    context: ShowcaseDialogStateContext,
    node: DomainTypes.ShowcaseNode,
  ): void {
    Reflect.set(context.duplicateReturnNodeIdReference, "current", node.id);
    context.setDuplicateSourceId(node.id);
  },
  closeDuplicateAction = function closeDuplicateAction(
    context: ShowcaseDialogStateContext,
  ): void {
    context.setDuplicateSourceId(undefined);
  },
  openReplaceFinderAction = function openReplaceFinderAction(
    context: ShowcaseDialogStateContext,
    node: DomainTypes.ShowcaseNode,
  ): void {
    context.setReplaceNodeId(node.id);
  },
  openSiblingTrayAction = function openSiblingTrayAction(
    context: ShowcaseDialogStateContext,
    node: DomainTypes.ShowcaseNode | undefined,
  ): void {
    if (!node || !isNoteNode(node) || !node.note) {
      return;
    }
    Reflect.set(context.siblingTrayReturnNodeIdReference, "current", node.id);
    context.setSiblingTrayNodeId(node.id);
  },
  // The picker takes focus, so the tray must not pull it back to the chip.
  browseAllSiblingsAction = function browseAllSiblingsAction(
    context: ShowcaseDialogStateContext,
    node: DomainTypes.ShowcaseNode,
  ): void {
    Reflect.set(context.siblingTrayReturnNodeIdReference, "current", undefined);
    context.setSiblingTrayNodeId(undefined);
    context.setReplaceNodeId(node.id);
  },
  closeSiblingTrayAction = function closeSiblingTrayAction(
    context: ShowcaseDialogStateContext,
  ): void {
    context.setSiblingTrayNodeId(undefined);
  },
  createDialogActionsGroupOne = function createDialogActionsGroupOne(
    context: ShowcaseDialogStateContext,
  ): DialogActionsGroupOne {
    return {
      addAfter: createAddAfterHandler(context),
      browseAllSiblings: browseAllSiblingsAction.bind(undefined, context),
      closeDuplicate: closeDuplicateAction.bind(undefined, context),
      closeSiblingTray: closeSiblingTrayAction.bind(undefined, context),
      openAdd: createOpenAddHandler(context),
      openAddCategory: openAddCategoryAction.bind(undefined, context),
      openDuplicate: openDuplicateAction.bind(undefined, context),
    };
  },
  createDialogActionsGroupTwo = function createDialogActionsGroupTwo(
    context: ShowcaseDialogStateContext,
  ): DialogActionsGroupTwo {
    return {
      openRename: openRenameAction.bind(undefined, context),
      openReplaceFinder: openReplaceFinderAction.bind(undefined, context),
      openSiblingTray: openSiblingTrayAction.bind(undefined, context),
    };
  },
  buildDialogStateGroupOne = function buildDialogStateGroupOne(
    context: ShowcaseDialogStateContext,
    actions: DialogActionsGroupOne,
  ): ShowcaseDialogStateGroupOne {
    return {
      addAfter: actions.addAfter,
      addTarget: context.addTarget,
      browseAllSiblings: actions.browseAllSiblings,
      closeDuplicate: actions.closeDuplicate,
      closeSiblingTray: actions.closeSiblingTray,
      duplicateReturnNodeIdRef: context.duplicateReturnNodeIdReference,
      duplicateSourceId: context.duplicateSourceId,
      editShellId: context.editShellId,
      moveTargetId: context.moveTargetId,
      nameDialog: context.nameDialog,
      openAdd: actions.openAdd,
      openAddCategory: actions.openAddCategory,
      openDuplicate: actions.openDuplicate,
    };
  },
  buildDialogStateGroupTwo = function buildDialogStateGroupTwo(
    context: ShowcaseDialogStateContext,
    actions: DialogActionsGroupTwo,
  ): ShowcaseDialogStateGroupTwo {
    return {
      openRename: actions.openRename,
      openReplaceFinder: actions.openReplaceFinder,
      openSiblingTray: actions.openSiblingTray,
      replaceNodeId: context.replaceNodeId,
      setAddTarget: context.setAddTarget,
      setEditShellId: context.setEditShellId,
      setMoveTargetId: context.setMoveTargetId,
      setNameDialog: context.setNameDialog,
      setReplaceNodeId: context.setReplaceNodeId,
      setSiblingTrayNodeId: context.setSiblingTrayNodeId,
      siblingTrayNodeId: context.siblingTrayNodeId,
      siblingTrayReturnNodeIdRef: context.siblingTrayReturnNodeIdReference,
    };
  },
  buildShowcaseDialogStateResult = function buildShowcaseDialogStateResult(
    context: ShowcaseDialogStateContext,
  ): ShowcaseDialogStateGroupOne & ShowcaseDialogStateGroupTwo {
    const actionsOne = createDialogActionsGroupOne(context),
      actionsTwo = createDialogActionsGroupTwo(context);
    return {
      ...buildDialogStateGroupOne(context, actionsOne),
      ...buildDialogStateGroupTwo(context, actionsTwo),
    };
  },
  useShowcaseDialogStateModel = function useShowcaseDialogStateModel(
    onDeleteSuggestion: (category: DomainTypes.Category) => Promise<void>,
  ): ShowcaseDialogStateGroupOne & ShowcaseDialogStateGroupTwo {
    const addState = useShowcaseAddState(),
      siblingState = useShowcaseSiblingState(),
      nameState = useShowcaseNameState(),
      duplicateState = useShowcaseDuplicateState(),
      context: ShowcaseDialogStateContext = {
        ...addState,
        ...duplicateState,
        ...nameState,
        ...siblingState,
        onDeleteSuggestion,
      };
    return buildShowcaseDialogStateResult(context);
  },
  showcaseDialogStateModelModule = {
    useShowcaseDialogStateModel,
  };

export default showcaseDialogStateModelModule;
