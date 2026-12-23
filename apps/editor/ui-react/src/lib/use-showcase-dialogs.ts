import type { AddMode, AddTarget, NameDialogState } from "./showcase-screen";
import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import showcaseDialogDerivedModule from "./showcase-dialog-derived";
import useShowcaseDialogEffectsModule from "./use-showcase-dialog-effects";
import useShowcaseDialogStateModule from "./use-showcase-dialog-state";

interface UseShowcaseDialogsOptions {
  readonly categories: readonly DomainTypes.Category[];
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly showcaseId: number;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly onDeleteSuggestion: (
    category: DomainTypes.Category,
  ) => Promise<void>;
}

const { showcaseDialogDerived } = showcaseDialogDerivedModule,
  { useShowcaseDialogEffects } = useShowcaseDialogEffectsModule,
  { useShowcaseDialogState } = useShowcaseDialogStateModule,
  // Every overlay the canvas can open, and the return refs that restore focus
  // When it closes. The writes stay with the tree actions; this hook only owns
  // What is open and what the dialog needs to render.
  useShowcaseDialogs = function useShowcaseDialogs(
    options: UseShowcaseDialogsOptions,
  ): {
    addAfter: (
      mode: AddMode,
    ) => (
      parent: DomainTypes.ShowcaseNode | undefined,
      node?: DomainTypes.ShowcaseNode,
    ) => void;
    addTarget: AddTarget | undefined;
    browseAllSiblings: (node: DomainTypes.ShowcaseNode) => void;
    closeDuplicate: () => void;
    closeSiblingTray: () => void;
    duplicateSourceId: number | undefined;
    duplicateSourceNode: DomainTypes.ShowcaseNode | undefined;
    editShellId: number | undefined;
    editShellNode: DomainTypes.ShowcaseNode | undefined;
    moveTargetId: number | undefined;
    moveTargetNode: DomainTypes.ShowcaseNode | undefined;
    nameDialog: NameDialogState | undefined;
    nameDialogSuggestions: readonly DomainTypes.Category[];
    openAdd: (
      parent: DomainTypes.ShowcaseNode | undefined,
      afterId?: number,
      mode?: AddMode,
    ) => void;
    openAddCategory: () => void;
    openDuplicate: (node: DomainTypes.ShowcaseNode) => void;
    openRename: (node: DomainTypes.ShowcaseNode) => void;
    openReplaceFinder: (node: DomainTypes.ShowcaseNode) => void;
    openSiblingTray: (node: DomainTypes.ShowcaseNode | undefined) => void;
    otherShowcases: DomainTypes.Showcase[];
    replaceNode: DomainTypes.ShowcaseNode | undefined;
    replaceNodeId: number | undefined;
    setAddTarget: Dispatch<SetStateAction<AddTarget | undefined>>;
    setEditShellId: Dispatch<SetStateAction<number | undefined>>;
    setMoveTargetId: Dispatch<SetStateAction<number | undefined>>;
    setNameDialog: Dispatch<SetStateAction<NameDialogState | undefined>>;
    setReplaceNodeId: Dispatch<SetStateAction<number | undefined>>;
    setSiblingTrayNodeId: Dispatch<SetStateAction<number | undefined>>;
    siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
    siblingTrayNodeId: number | undefined;
  } {
    const state = useShowcaseDialogState(options.onDeleteSuggestion);

    useShowcaseDialogEffects({
      duplicateReturnNodeIdRef: state.duplicateReturnNodeIdRef,
      duplicateSourceId: state.duplicateSourceId,
      sectionRef: options.sectionRef,
      siblingTrayNodeId: state.siblingTrayNodeId,
      siblingTrayReturnNodeIdRef: state.siblingTrayReturnNodeIdRef,
    });

    {
      const derived = showcaseDialogDerived({
        categories: options.categories,
        duplicateSourceId: state.duplicateSourceId,
        editShellId: state.editShellId,
        moveTargetId: state.moveTargetId,
        nameDialog: state.nameDialog,
        nodes: options.nodes,
        replaceNodeId: state.replaceNodeId,
        showcaseId: options.showcaseId,
        showcases: options.showcases,
        siblingTrayNodeId: state.siblingTrayNodeId,
      });

      return {
        addAfter: state.addAfter,
        addTarget: state.addTarget,
        browseAllSiblings: state.browseAllSiblings,
        closeDuplicate: state.closeDuplicate,
        closeSiblingTray: state.closeSiblingTray,
        duplicateSourceId: state.duplicateSourceId,
        duplicateSourceNode: derived.duplicateSourceNode,
        editShellId: state.editShellId,
        editShellNode: derived.editShellNode,
        moveTargetId: state.moveTargetId,
        moveTargetNode: derived.moveTargetNode,
        nameDialog: state.nameDialog,
        nameDialogSuggestions: derived.nameDialogSuggestions,
        openAdd: state.openAdd,
        openAddCategory: state.openAddCategory,
        openDuplicate: state.openDuplicate,
        openRename: state.openRename,
        openReplaceFinder: state.openReplaceFinder,
        openSiblingTray: state.openSiblingTray,
        otherShowcases: derived.otherShowcases,
        replaceNode: derived.replaceNode,
        replaceNodeId: state.replaceNodeId,
        setAddTarget: state.setAddTarget,
        setEditShellId: state.setEditShellId,
        setMoveTargetId: state.setMoveTargetId,
        setNameDialog: state.setNameDialog,
        setReplaceNodeId: state.setReplaceNodeId,
        setSiblingTrayNodeId: state.setSiblingTrayNodeId,
        siblingTrayNode: derived.siblingTrayNode,
        siblingTrayNodeId: state.siblingTrayNodeId,
      };
    }
  };

export default useShowcaseDialogs;
