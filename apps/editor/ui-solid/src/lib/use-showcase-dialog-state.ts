/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The use-showcase-dialog-state module keeps the ported React structure and co-located handlers. */
import type { Setter } from "solid-js";
import type { AddMode, AddTarget, NameDialogState } from "./showcase-screen";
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
    categorySolid: DomainTypes.Category,
  ) => Promise<void>;
  readonly replaceNodeId: number | undefined;
  readonly setAddTarget: Setter<AddTarget | undefined>;
  readonly setDuplicateSourceId: Setter<number | undefined>;
  readonly setEditShellId: Setter<number | undefined>;
  readonly setMoveTargetId: Setter<number | undefined>;
  readonly setNameDialog: Setter<NameDialogState | undefined>;
  readonly setReplaceNodeId: Setter<number | undefined>;
  readonly setSiblingTrayNodeId: Setter<number | undefined>;
  readonly siblingTrayNodeId: number | undefined;
  readonly siblingTrayReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
}

type OpenAddHandler = (
  parentSolid: DomainTypes.ShowcaseNode | undefined,
  afterIdSolid?: number,
  modeSolid?: AddMode,
) => void;

type AddAfterTargetHandler = (
  parentSolid: DomainTypes.ShowcaseNode | undefined,
  nodeSolid?: DomainTypes.ShowcaseNode,
) => void;

type AddAfterHandler = (modeSolid: AddMode) => AddAfterTargetHandler;

interface OpenAddRequest {
  readonly afterId: number | undefined;
  readonly mode: AddMode;
  readonly parent: DomainTypes.ShowcaseNode | undefined;
}

interface DialogActions {
  readonly addAfter: AddAfterHandler;
  readonly browseAllSiblings: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly closeDuplicate: () => void;
  readonly closeSiblingTray: () => void;
  readonly openAdd: OpenAddHandler;
  readonly openAddCategory: () => void;
  readonly openDuplicate: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly openRename: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly openReplaceFinder: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly openSiblingTray: (
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ) => void;
}

interface ShowcaseDialogStateResult extends DialogActions {
  readonly addTarget: AddTarget | undefined;
  readonly duplicateReturnNodeIdRef: LockedReferenceObject<number | undefined>;
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly moveTargetId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly replaceNodeId: number | undefined;
  readonly setAddTarget: Setter<AddTarget | undefined>;
  readonly setEditShellId: Setter<number | undefined>;
  readonly setMoveTargetId: Setter<number | undefined>;
  readonly setNameDialog: Setter<NameDialogState | undefined>;
  readonly setReplaceNodeId: Setter<number | undefined>;
  readonly setSiblingTrayNodeId: Setter<number | undefined>;
  readonly siblingTrayNodeId: number | undefined;
  readonly siblingTrayReturnNodeIdRef: LockedReferenceObject<
    number | undefined
  >;
}

const {
    useShowcaseAddState: useShowcaseAddStateSolid,
    useShowcaseDuplicateState: useShowcaseDuplicateStateSolid,
    useShowcaseNameState: useShowcaseNameStateSolid,
    useShowcaseSiblingState: useShowcaseSiblingStateSolid,
  } = showcaseDialogStateStoreModule,
  {
    ADD_CATEGORY_DIALOG: ADD_CATEGORY_DIALOGSolid,
    resolveRenameDialog: resolveRenameDialogSolid,
  } = showcaseDialogHelpersModule,
  { isNoteNode: isNoteNodeSolid } = showcaseTreeModule,
  showAddDialogSolid = function showAddDialogSolid(
    contextSolid: ShowcaseDialogStateContext,
    requestSolid: OpenAddRequest,
  ): void {
    if (!requestSolid.parent) {
      return;
    }
    contextSolid.setAddTarget({
      afterId: requestSolid.afterId,
      mode: requestSolid.mode,
      parent: requestSolid.parent,
    });
  },
  openAddCategorySolid = function openAddCategorySolid(
    contextSolid: ShowcaseDialogStateContext,
  ): void {
    contextSolid.setNameDialog({
      ...ADD_CATEGORY_DIALOGSolid,
      kind: "add-category",
      onDeleteSuggestion: contextSolid.onDeleteSuggestion,
    });
  },
  openRenameSolid = function openRenameSolid(
    contextSolid: ShowcaseDialogStateContext,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): void {
    contextSolid.setNameDialog(resolveRenameDialogSolid(nodeSolid));
  },
  openDuplicateSolid = function openDuplicateSolid(
    contextSolid: ShowcaseDialogStateContext,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): void {
    Reflect.set(
      contextSolid.duplicateReturnNodeIdReference,
      "current",
      nodeSolid.id,
    );
    contextSolid.setDuplicateSourceId(nodeSolid.id);
  },
  closeDuplicateSolid = function closeDuplicateSolid(
    contextSolid: ShowcaseDialogStateContext,
  ): void {
    contextSolid.setDuplicateSourceId(undefined);
  },
  openReplaceFinderSolid = function openReplaceFinderSolid(
    contextSolid: ShowcaseDialogStateContext,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): void {
    contextSolid.setReplaceNodeId(nodeSolid.id);
  },
  openSiblingTraySolid = function openSiblingTraySolid(
    contextSolid: ShowcaseDialogStateContext,
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ): void {
    if (!nodeSolid || !isNoteNodeSolid(nodeSolid) || !nodeSolid.note) {
      return;
    }
    Reflect.set(
      contextSolid.siblingTrayReturnNodeIdReference,
      "current",
      nodeSolid.id,
    );
    contextSolid.setSiblingTrayNodeId(nodeSolid.id);
  },
  browseAllSiblingsSolid = function browseAllSiblingsSolid(
    contextSolid: ShowcaseDialogStateContext,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): void {
    Reflect.set(
      contextSolid.siblingTrayReturnNodeIdReference,
      "current",
      undefined,
    );
    contextSolid.setSiblingTrayNodeId(undefined);
    contextSolid.setReplaceNodeId(nodeSolid.id);
  },
  closeSiblingTraySolid = function closeSiblingTraySolid(
    contextSolid: ShowcaseDialogStateContext,
  ): void {
    contextSolid.setSiblingTrayNodeId(undefined);
  },
  createDialogActionsSolid = function createDialogActionsSolid(
    contextSolid: ShowcaseDialogStateContext,
  ): DialogActions {
    return {
      addAfter: function addAfter(modeSolid: AddMode): AddAfterTargetHandler {
        return function handleAddAfterSolid(
          parentSolid: DomainTypes.ShowcaseNode | undefined,
          nodeSolid?: DomainTypes.ShowcaseNode,
        ): void {
          showAddDialogSolid(contextSolid, {
            afterId: nodeSolid?.id,
            mode: modeSolid,
            parent: parentSolid,
          });
        };
      },
      browseAllSiblings: (nodeSolid): void => {
        browseAllSiblingsSolid(contextSolid, nodeSolid);
      },
      closeDuplicate: (): void => {
        closeDuplicateSolid(contextSolid);
      },
      closeSiblingTray: (): void => {
        closeSiblingTraySolid(contextSolid);
      },
      openAdd: function openAdd(
        parentSolid: DomainTypes.ShowcaseNode | undefined,
        afterIdSolid?: number,
        modeSolid: AddMode = "notes",
      ): void {
        showAddDialogSolid(contextSolid, {
          afterId: afterIdSolid,
          mode: modeSolid,
          parent: parentSolid,
        });
      },
      openAddCategory: (): void => {
        openAddCategorySolid(contextSolid);
      },
      openDuplicate: (nodeSolid): void => {
        openDuplicateSolid(contextSolid, nodeSolid);
      },
      openRename: (nodeSolid): void => {
        openRenameSolid(contextSolid, nodeSolid);
      },
      openReplaceFinder: (nodeSolid): void => {
        openReplaceFinderSolid(contextSolid, nodeSolid);
      },
      openSiblingTray: (nodeSolid): void => {
        openSiblingTraySolid(contextSolid, nodeSolid);
      },
    };
  },
  useShowcaseDialogStateSolid = function useShowcaseDialogStateSolid(
    onDeleteSuggestionSolid: (
      categorySolid: DomainTypes.Category,
    ) => Promise<void>,
  ): ShowcaseDialogStateResult {
    const addStateSolid = useShowcaseAddStateSolid(),
      siblingStateSolid = useShowcaseSiblingStateSolid(),
      nameStateSolid = useShowcaseNameStateSolid(),
      duplicateStateSolid = useShowcaseDuplicateStateSolid(),
      contextSolid: ShowcaseDialogStateContext = {
        get addTarget(): AddTarget | undefined {
          return addStateSolid.addTarget;
        },
        get duplicateReturnNodeIdReference(): LockedReferenceObject<
          number | undefined
        > {
          return duplicateStateSolid.duplicateReturnNodeIdReference;
        },
        get duplicateSourceId(): number | undefined {
          return duplicateStateSolid.duplicateSourceId;
        },
        get editShellId(): number | undefined {
          return nameStateSolid.editShellId;
        },
        get moveTargetId(): number | undefined {
          return nameStateSolid.moveTargetId;
        },
        get nameDialog(): NameDialogState | undefined {
          return nameStateSolid.nameDialog;
        },
        onDeleteSuggestion: onDeleteSuggestionSolid,
        get replaceNodeId(): number | undefined {
          return addStateSolid.replaceNodeId;
        },
        setAddTarget: addStateSolid.setAddTarget,
        setDuplicateSourceId: duplicateStateSolid.setDuplicateSourceId,
        setEditShellId: nameStateSolid.setEditShellId,
        setMoveTargetId: nameStateSolid.setMoveTargetId,
        setNameDialog: nameStateSolid.setNameDialog,
        setReplaceNodeId: addStateSolid.setReplaceNodeId,
        setSiblingTrayNodeId: siblingStateSolid.setSiblingTrayNodeId,
        get siblingTrayNodeId(): number | undefined {
          return siblingStateSolid.siblingTrayNodeId;
        },
        siblingTrayReturnNodeIdReference:
          siblingStateSolid.siblingTrayReturnNodeIdReference,
      },
      actionsSolid = createDialogActionsSolid(contextSolid);
    return {
      get addAfter(): AddAfterHandler {
        return actionsSolid.addAfter;
      },
      get addTarget(): AddTarget | undefined {
        return addStateSolid.addTarget;
      },
      get browseAllSiblings(): (nodeSolid: DomainTypes.ShowcaseNode) => void {
        return actionsSolid.browseAllSiblings;
      },
      get closeDuplicate(): () => void {
        return actionsSolid.closeDuplicate;
      },
      get closeSiblingTray(): () => void {
        return actionsSolid.closeSiblingTray;
      },
      get duplicateReturnNodeIdRef(): LockedReferenceObject<
        number | undefined
      > {
        return duplicateStateSolid.duplicateReturnNodeIdReference;
      },
      get duplicateSourceId(): number | undefined {
        return duplicateStateSolid.duplicateSourceId;
      },
      get editShellId(): number | undefined {
        return nameStateSolid.editShellId;
      },
      get moveTargetId(): number | undefined {
        return nameStateSolid.moveTargetId;
      },
      get nameDialog(): NameDialogState | undefined {
        return nameStateSolid.nameDialog;
      },
      get openAdd(): OpenAddHandler {
        return actionsSolid.openAdd;
      },
      get openAddCategory(): () => void {
        return actionsSolid.openAddCategory;
      },
      get openDuplicate(): (nodeSolid: DomainTypes.ShowcaseNode) => void {
        return actionsSolid.openDuplicate;
      },
      get openRename(): (nodeSolid: DomainTypes.ShowcaseNode) => void {
        return actionsSolid.openRename;
      },
      get openReplaceFinder(): (nodeSolid: DomainTypes.ShowcaseNode) => void {
        return actionsSolid.openReplaceFinder;
      },
      get openSiblingTray(): (
        nodeSolid: DomainTypes.ShowcaseNode | undefined,
      ) => void {
        return actionsSolid.openSiblingTray;
      },
      get replaceNodeId(): number | undefined {
        return addStateSolid.replaceNodeId;
      },
      setAddTarget: addStateSolid.setAddTarget,
      setEditShellId: nameStateSolid.setEditShellId,
      setMoveTargetId: nameStateSolid.setMoveTargetId,
      setNameDialog: nameStateSolid.setNameDialog,
      setReplaceNodeId: addStateSolid.setReplaceNodeId,
      setSiblingTrayNodeId: siblingStateSolid.setSiblingTrayNodeId,
      get siblingTrayNodeId(): number | undefined {
        return siblingStateSolid.siblingTrayNodeId;
      },
      get siblingTrayReturnNodeIdRef(): LockedReferenceObject<
        number | undefined
      > {
        return siblingStateSolid.siblingTrayReturnNodeIdReference;
      },
    };
  },
  useShowcaseDialogStateModuleSolid = {
    useShowcaseDialogState: useShowcaseDialogStateSolid,
  };

export default useShowcaseDialogStateModuleSolid;
