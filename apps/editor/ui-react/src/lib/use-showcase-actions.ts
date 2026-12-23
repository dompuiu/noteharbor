import { type Dispatch, type SetStateAction, useEffect, useRef } from "react";
import showcaseScreenModule, {
  type AddTarget,
  type CardFilter,
  type NameDialogState,
} from "./showcase-screen";
import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import createShowcaseAddsActions from "./showcase-action-adds";
import createShowcaseCategoryActions from "./showcase-action-categories";
import createShowcaseItemActions from "./showcase-action-items";
import createShowcaseMoveActions from "./showcase-action-moves";
import createShowcaseNoteActions from "./showcase-action-notes";
import createShowcaseOwnershipActions from "./showcase-action-ownership";
import showcaseActionHelpersModule from "./showcase-action-helpers";
import { useNavigate } from "react-router-dom";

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

interface UseShowcaseActionsOptions {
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

interface OwnershipFocusTarget {
  readonly nodeId: number | undefined;
  readonly role: "check" | "ownership";
}

const { focusShowcaseControl } = showcaseScreenModule,
  { resolveOwnershipFocusSelector } = showcaseActionHelpersModule,
  // Every write the canvas makes to the tree, grouped by the card it operates
  // On. The tree hook owns loading and shared patches; the dialogs hook owns what
  // Is open; this hook turns a menu or dialog choice into one request and one
  // Toast.
  useShowcaseActions = function useShowcaseActions(
    options: UseShowcaseActionsOptions,
  ): {
    handleAddCategory: (name: string) => Promise<void>;
    handleAddGrouping: (name: string) => Promise<void>;
    handleAddNotes: (
      noteIds: readonly number[],
      allNotes: readonly DomainTypes.Note[],
    ) => Promise<void>;
    handleAddShells: (
      entries: readonly DomainTypes.CatalogEntry[],
    ) => Promise<void>;
    handleClearCover: (groupingNode: DomainTypes.ShowcaseNode) => Promise<void>;
    handleDuplicateNode: (
      targetShowcaseId: number,
      parentId?: number,
    ) => Promise<void>;
    handleEditShell: (
      entries: readonly DomainTypes.CatalogEntry[],
    ) => Promise<void>;
    handleMoveCategory: (
      node: DomainTypes.ShowcaseNode,
      direction: number,
    ) => Promise<void>;
    handleMoveNode: (
      sourceId: number,
      parentId: number | undefined,
      position: number,
    ) => Promise<boolean>;
    handleMoveOut: (node: DomainTypes.ShowcaseNode) => void;
    handleOwnershipToggle: (
      note: DomainTypes.Note | undefined,
      isOwned: boolean,
      nodeId?: number,
    ) => void;
    handleRemove: (node?: DomainTypes.ShowcaseNode) => Promise<void>;
    handleReorder: (
      parentId: number | undefined,
      orderedIds: readonly number[],
    ) => Promise<void>;
    handleReplaceNode: (noteIds: readonly number[]) => Promise<void>;
    handleSetCover: (noteNode: DomainTypes.ShowcaseNode) => Promise<void>;
    handleSiblingReplace: (sibling: DomainTypes.Note) => Promise<void>;
    submitNameDialog: (trimmed: string) => Promise<void>;
  } {
    const {
        showcaseId,
        showcases,
        refreshShowcases,
        confirm,
        toastHost,
        sectionRef,
        tree,
        dialogs,
        urlDrillIds,
        displayNode,
        loading,
        cardFilter,
      } = options,
      navigate = useNavigate(),
      {
        nodes,
        nodesRef,
        categories,
        setNodes,
        setActionError,
        setAnnouncement,
        reportActionError,
        replaceServerNode,
        placeCreated,
        refreshCategoryPool,
      } = tree,
      ownershipFocusReference = useRef<OwnershipFocusTarget | undefined>(
        undefined,
      ),
      {
        addTarget,
        nameDialog,
        replaceNodeId,
        setReplaceNodeId,
        editShellId,
        duplicateSourceId,
        siblingTrayNodeId,
        setSiblingTrayNodeId,
      } = dialogs,
      refreshShowcasesQuietly =
        showcaseActionHelpersModule.createShowcasesRefresher(refreshShowcases),
      {
        handleAddCategory,
        handleMoveCategory,
        handleReorder,
        submitNameDialog,
      } = createShowcaseCategoryActions({
        categories,
        nameDialog,
        nodes,
        nodesRef,
        refreshCategoryPool,
        refreshShowcasesQuietly,
        replaceServerNode,
        reportActionError,
        setActionError,
        setNodes,
        showcaseId,
      }),
      { handleMoveNode, handleMoveOut } = createShowcaseMoveActions({
        nodesRef,
        reportActionError,
        sectionRef,
        setActionError,
        setAnnouncement,
        setNodes,
        toastHost,
      }),
      { handleAddGrouping, handleAddNotes, handleAddShells } =
        createShowcaseAddsActions({
          addTarget,
          placeCreated,
          reportActionError,
          setActionError,
          showcaseId,
        }),
      {
        handleClearCover,
        handleDuplicateNode,
        handleEditShell,
        handleRemove,
        handleSetCover,
      } = createShowcaseItemActions({
        confirm,
        displayNode,
        duplicateSourceId,
        editShellId,
        navigate,
        nodesRef,
        refreshCategoryPool,
        refreshShowcasesQuietly,
        replaceServerNode,
        reportActionError,
        setActionError,
        setNodes,
        showcases,
        toastHost,
        urlDrillIds,
      }),
      { handleReplaceNode, handleSiblingReplace } = createShowcaseNoteActions({
        nodesRef,
        refreshShowcasesQuietly,
        replaceNodeId,
        replaceServerNode,
        reportActionError,
        setActionError,
        setNodes,
        setReplaceNodeId,
        setSiblingTrayNodeId,
        showcaseId,
        siblingTrayNodeId,
        toastHost,
      }),
      { applyOwnershipToggle } = createShowcaseOwnershipActions({
        nodes,
        refreshShowcasesQuietly,
        setNodes,
        toastHost,
      }),
      setOwnershipFocus = function setOwnershipFocus(
        target: OwnershipFocusTarget | undefined,
      ): void {
        ownershipFocusReference.current = target;
      },
      handleOwnershipToggle = function handleOwnershipToggle(
        note: DomainTypes.Note | undefined,
        isOwned: boolean,
        nodeId?: number,
      ): void {
        applyOwnershipToggle({
          isOwned,
          nodeId,
          note,
          setFocus: setOwnershipFocus,
        });
      };

    useEffect(() => {
      const target = ownershipFocusReference.current;

      if (target?.nodeId === undefined || loading) {
        return;
      }

      ownershipFocusReference.current = undefined;
      focusShowcaseControl(
        sectionRef,
        resolveOwnershipFocusSelector(target, sectionRef, cardFilter),
      );
    }, [cardFilter, loading, nodes, sectionRef]);

    return {
      handleAddCategory,
      handleAddGrouping,
      handleAddNotes,
      handleAddShells,
      handleClearCover,
      handleDuplicateNode,
      handleEditShell,
      handleMoveCategory,
      handleMoveNode,
      handleMoveOut,
      handleOwnershipToggle,
      handleRemove,
      handleReorder,
      handleReplaceNode,
      handleSetCover,
      handleSiblingReplace,
      submitNameDialog,
    };
  };

export default useShowcaseActions;
