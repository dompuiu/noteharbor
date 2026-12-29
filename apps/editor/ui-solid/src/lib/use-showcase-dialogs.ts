/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, eslint/sort-keys, typescript/prefer-readonly-parameter-types -- The use-showcase-dialogs module keeps the ported React structure and co-located handlers. */
import { type Setter, createMemo } from "solid-js";
import type { AddMode, AddTarget, NameDialogState } from "./showcase-screen";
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
    categorySolid: DomainTypes.Category,
  ) => Promise<void>;
}

interface ShowcaseDialogsResult {
  readonly addAfter: (
    modeSolid: AddMode,
  ) => (
    parentSolid: DomainTypes.ShowcaseNode | undefined,
    nodeSolid?: DomainTypes.ShowcaseNode,
  ) => void;
  readonly addTarget: AddTarget | undefined;
  readonly browseAllSiblings: (nodeSolid: DomainTypes.ShowcaseNode) => void;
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
    parentSolid: DomainTypes.ShowcaseNode | undefined,
    afterIdSolid?: number,
    modeSolid?: AddMode,
  ) => void;
  readonly openAddCategory: () => void;
  readonly openDuplicate: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly openRename: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly openReplaceFinder: (nodeSolid: DomainTypes.ShowcaseNode) => void;
  readonly openSiblingTray: (
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ) => void;
  readonly otherShowcases: readonly DomainTypes.Showcase[];
  readonly replaceNode: DomainTypes.ShowcaseNode | undefined;
  readonly replaceNodeId: number | undefined;
  readonly setAddTarget: Setter<AddTarget | undefined>;
  readonly setEditShellId: Setter<number | undefined>;
  readonly setMoveTargetId: Setter<number | undefined>;
  readonly setNameDialog: Setter<NameDialogState | undefined>;
  readonly setReplaceNodeId: Setter<number | undefined>;
  readonly setSiblingTrayNodeId: Setter<number | undefined>;
  readonly siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
  readonly siblingTrayNodeId: number | undefined;
}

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

const { showcaseDialogDerived: showcaseDialogDerivedSolid } =
    showcaseDialogDerivedModule,
  { useShowcaseDialogEffects: useShowcaseDialogEffectsSolid } =
    useShowcaseDialogEffectsModule,
  { useShowcaseDialogState: useShowcaseDialogStateSolid } =
    useShowcaseDialogStateModule,
  useShowcaseDialogStateEffectsSolid =
    function useShowcaseDialogStateEffectsSolid(
      optionsSolid: UseShowcaseDialogsOptions,
      stateSolid: ShowcaseDialogsState,
    ): void {
      useShowcaseDialogEffectsSolid({
        get duplicateSourceId() {
          return stateSolid.duplicateSourceId;
        },
        duplicateReturnNodeIdRef: stateSolid.duplicateReturnNodeIdRef,
        get sectionRef() {
          return optionsSolid.sectionRef;
        },
        get siblingTrayNodeId() {
          return stateSolid.siblingTrayNodeId;
        },
        siblingTrayReturnNodeIdRef: stateSolid.siblingTrayReturnNodeIdRef,
      });
    },
  deriveShowcaseDialogsSolid = function deriveShowcaseDialogsSolid(
    optionsSolid: UseShowcaseDialogsOptions,
    stateSolid: ShowcaseDialogsState,
  ): ShowcaseDialogsDerived {
    return showcaseDialogDerivedSolid({
      get categories() {
        return optionsSolid.categories;
      },
      get duplicateSourceId() {
        return stateSolid.duplicateSourceId;
      },
      get editShellId() {
        return stateSolid.editShellId;
      },
      get moveTargetId() {
        return stateSolid.moveTargetId;
      },
      get nameDialog() {
        return stateSolid.nameDialog;
      },
      get nodes() {
        return optionsSolid.nodes;
      },
      get replaceNodeId() {
        return stateSolid.replaceNodeId;
      },
      get showcaseId() {
        return optionsSolid.showcaseId;
      },
      get showcases() {
        return optionsSolid.showcases;
      },
      get siblingTrayNodeId() {
        return stateSolid.siblingTrayNodeId;
      },
    });
  },
  buildShowcaseDialogsResultSolid = function buildShowcaseDialogsResultSolid(
    stateSolid: ShowcaseDialogsState,
    derivedSolid: () => ShowcaseDialogsDerived,
  ): ShowcaseDialogsResult {
    return {
      get addAfter(): ShowcaseDialogsResult["addAfter"] {
        return stateSolid.addAfter;
      },
      get addTarget(): AddTarget | undefined {
        return stateSolid.addTarget;
      },
      get browseAllSiblings(): (nodeSolid: DomainTypes.ShowcaseNode) => void {
        return stateSolid.browseAllSiblings;
      },
      get closeDuplicate(): () => void {
        return stateSolid.closeDuplicate;
      },
      get closeSiblingTray(): () => void {
        return stateSolid.closeSiblingTray;
      },
      get duplicateSourceId(): number | undefined {
        return stateSolid.duplicateSourceId;
      },
      get duplicateSourceNode(): DomainTypes.ShowcaseNode | undefined {
        return derivedSolid().duplicateSourceNode;
      },
      get editShellId(): number | undefined {
        return stateSolid.editShellId;
      },
      get editShellNode(): DomainTypes.ShowcaseNode | undefined {
        return derivedSolid().editShellNode;
      },
      get moveTargetId(): number | undefined {
        return stateSolid.moveTargetId;
      },
      get moveTargetNode(): DomainTypes.ShowcaseNode | undefined {
        return derivedSolid().moveTargetNode;
      },
      get nameDialog(): NameDialogState | undefined {
        return stateSolid.nameDialog;
      },
      get nameDialogSuggestions(): readonly DomainTypes.Category[] {
        return derivedSolid().nameDialogSuggestions;
      },
      get openAdd(): ShowcaseDialogsResult["openAdd"] {
        return stateSolid.openAdd;
      },
      get openAddCategory(): () => void {
        return stateSolid.openAddCategory;
      },
      get openDuplicate(): (nodeSolid: DomainTypes.ShowcaseNode) => void {
        return stateSolid.openDuplicate;
      },
      get openRename(): (nodeSolid: DomainTypes.ShowcaseNode) => void {
        return stateSolid.openRename;
      },
      get openReplaceFinder(): (nodeSolid: DomainTypes.ShowcaseNode) => void {
        return stateSolid.openReplaceFinder;
      },
      get openSiblingTray(): (
        nodeSolid: DomainTypes.ShowcaseNode | undefined,
      ) => void {
        return stateSolid.openSiblingTray;
      },
      get otherShowcases(): readonly DomainTypes.Showcase[] {
        return derivedSolid().otherShowcases;
      },
      get replaceNode(): DomainTypes.ShowcaseNode | undefined {
        return derivedSolid().replaceNode;
      },
      get replaceNodeId(): number | undefined {
        return stateSolid.replaceNodeId;
      },
      get setAddTarget(): Setter<AddTarget | undefined> {
        return stateSolid.setAddTarget;
      },
      get setEditShellId(): Setter<number | undefined> {
        return stateSolid.setEditShellId;
      },
      get setMoveTargetId(): Setter<number | undefined> {
        return stateSolid.setMoveTargetId;
      },
      get setNameDialog(): Setter<NameDialogState | undefined> {
        return stateSolid.setNameDialog;
      },
      get setReplaceNodeId(): Setter<number | undefined> {
        return stateSolid.setReplaceNodeId;
      },
      get setSiblingTrayNodeId(): Setter<number | undefined> {
        return stateSolid.setSiblingTrayNodeId;
      },
      get siblingTrayNode(): DomainTypes.ShowcaseNode | undefined {
        return derivedSolid().siblingTrayNode;
      },
      get siblingTrayNodeId(): number | undefined {
        return stateSolid.siblingTrayNodeId;
      },
    };
  },
  useShowcaseDialogsSolid = function useShowcaseDialogsSolid(
    optionsSolid: UseShowcaseDialogsOptions,
  ): ShowcaseDialogsResult {
    const stateSolid = useShowcaseDialogStateSolid(
        async (categorySolid): Promise<void> => {
          await optionsSolid.onDeleteSuggestion(categorySolid);
        },
      ),
      derivedSolid = createMemo(() =>
        deriveShowcaseDialogsSolid(optionsSolid, stateSolid),
      );
    useShowcaseDialogStateEffectsSolid(optionsSolid, stateSolid);
    // eslint-disable-next-line solid/reactivity -- The result object reads the derived memo through getters.
    return buildShowcaseDialogsResultSolid(stateSolid, derivedSolid);
  };

export default useShowcaseDialogsSolid;
