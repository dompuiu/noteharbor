"use no memo";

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

interface ShowcaseDialogsResult {
  readonly addAfter: (
    mode: AddMode,
  ) => (
    parent: DomainTypes.ShowcaseNode | undefined,
    node?: DomainTypes.ShowcaseNode,
  ) => void;
  readonly addTarget: AddTarget | undefined;
  readonly browseAllSiblings: (node: DomainTypes.ShowcaseNode) => void;
  readonly closeDuplicate: () => void;
  readonly closeSiblingTray: () => void;
  readonly duplicateSourceId: number | undefined;
  readonly duplicateSourceNode: DomainTypes.ShowcaseNode | undefined;
  readonly editShellId: number | undefined;
  readonly editShellNode: DomainTypes.ShowcaseNode | undefined;
  readonly moveTargetId: number | undefined;
  readonly moveTargetNode: DomainTypes.ShowcaseNode | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly nameDialogSuggestions: readonly DomainTypes.Category[];
  readonly openAdd: (
    parent: DomainTypes.ShowcaseNode | undefined,
    afterId?: number,
    mode?: AddMode,
  ) => void;
  readonly openAddCategory: () => void;
  readonly openDuplicate: (node: DomainTypes.ShowcaseNode) => void;
  readonly openRename: (node: DomainTypes.ShowcaseNode) => void;
  readonly openReplaceFinder: (node: DomainTypes.ShowcaseNode) => void;
  readonly openSiblingTray: (
    node: DomainTypes.ShowcaseNode | undefined,
  ) => void;
  readonly otherShowcases: readonly DomainTypes.Showcase[];
  readonly replaceNode: DomainTypes.ShowcaseNode | undefined;
  readonly replaceNodeId: number | undefined;
  readonly setAddTarget: Dispatch<SetStateAction<AddTarget | undefined>>;
  readonly setEditShellId: Dispatch<SetStateAction<number | undefined>>;
  readonly setMoveTargetId: Dispatch<SetStateAction<number | undefined>>;
  readonly setNameDialog: Dispatch<SetStateAction<NameDialogState | undefined>>;
  readonly setReplaceNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly setSiblingTrayNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
  readonly siblingTrayNodeId: number | undefined;
}

type ShowcaseDialogsGroupOne = Pick<
  ShowcaseDialogsResult,
  | "addAfter"
  | "addTarget"
  | "browseAllSiblings"
  | "closeDuplicate"
  | "closeSiblingTray"
  | "duplicateSourceId"
  | "duplicateSourceNode"
  | "editShellId"
  | "editShellNode"
  | "moveTargetId"
>;

type ShowcaseDialogsGroupTwo = Pick<
  ShowcaseDialogsResult,
  | "moveTargetNode"
  | "nameDialog"
  | "nameDialogSuggestions"
  | "openAdd"
  | "openAddCategory"
  | "openDuplicate"
  | "openRename"
  | "openReplaceFinder"
  | "openSiblingTray"
  | "otherShowcases"
>;

type ShowcaseDialogsGroupThree = Pick<
  ShowcaseDialogsResult,
  | "replaceNode"
  | "replaceNodeId"
  | "setAddTarget"
  | "setEditShellId"
  | "setMoveTargetId"
  | "setNameDialog"
  | "setReplaceNodeId"
  | "setSiblingTrayNodeId"
  | "siblingTrayNode"
  | "siblingTrayNodeId"
>;

type ShowcaseDialogsState = ReturnType<
  typeof useShowcaseDialogStateModule.useShowcaseDialogState
>;

interface ShowcaseDialogsDerived {
  readonly duplicateSourceNode: DomainTypes.ShowcaseNode | undefined;
  readonly editShellNode: DomainTypes.ShowcaseNode | undefined;
  readonly moveTargetNode: DomainTypes.ShowcaseNode | undefined;
  readonly nameDialogSuggestions: readonly DomainTypes.Category[];
  readonly otherShowcases: readonly DomainTypes.Showcase[];
  readonly replaceNode: DomainTypes.ShowcaseNode | undefined;
  readonly siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
}

const { showcaseDialogDerived } = showcaseDialogDerivedModule,
  { useShowcaseDialogEffects } = useShowcaseDialogEffectsModule,
  { useShowcaseDialogState } = useShowcaseDialogStateModule,
  useShowcaseDialogStateEffects = function useShowcaseDialogStateEffects(
    options: UseShowcaseDialogsOptions,
    state: ShowcaseDialogsState,
  ): void {
    useShowcaseDialogEffects({
      duplicateReturnNodeIdRef: state.duplicateReturnNodeIdRef,
      duplicateSourceId: state.duplicateSourceId,
      sectionRef: options.sectionRef,
      siblingTrayNodeId: state.siblingTrayNodeId,
      siblingTrayReturnNodeIdRef: state.siblingTrayReturnNodeIdRef,
    });
  },
  deriveShowcaseDialogs = function deriveShowcaseDialogs(
    options: UseShowcaseDialogsOptions,
    state: ShowcaseDialogsState,
  ): ShowcaseDialogsDerived {
    return showcaseDialogDerived({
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
  },
  buildShowcaseDialogsGroupOne = function buildShowcaseDialogsGroupOne(
    state: ShowcaseDialogsState,
    derived: ShowcaseDialogsDerived,
  ): ShowcaseDialogsGroupOne {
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
    };
  },
  buildShowcaseDialogsGroupTwo = function buildShowcaseDialogsGroupTwo(
    state: ShowcaseDialogsState,
    derived: ShowcaseDialogsDerived,
  ): ShowcaseDialogsGroupTwo {
    return {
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
    };
  },
  buildShowcaseDialogsGroupThree = function buildShowcaseDialogsGroupThree(
    state: ShowcaseDialogsState,
    derived: ShowcaseDialogsDerived,
  ): ShowcaseDialogsGroupThree {
    return {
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
  },
  buildShowcaseDialogsResult = function buildShowcaseDialogsResult(
    state: ShowcaseDialogsState,
    derived: ShowcaseDialogsDerived,
  ): ShowcaseDialogsResult {
    return {
      ...buildShowcaseDialogsGroupOne(state, derived),
      ...buildShowcaseDialogsGroupTwo(state, derived),
      ...buildShowcaseDialogsGroupThree(state, derived),
    };
  },
  useShowcaseDialogs = function useShowcaseDialogs(
    options: UseShowcaseDialogsOptions,
  ): ShowcaseDialogsResult {
    const state = useShowcaseDialogState(options.onDeleteSuggestion);
    useShowcaseDialogStateEffects(options, state);
    return buildShowcaseDialogsResult(
      state,
      deriveShowcaseDialogs(options, state),
    );
  };

export default useShowcaseDialogs;
