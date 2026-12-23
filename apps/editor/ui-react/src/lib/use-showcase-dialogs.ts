import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import showcaseScreenModule, {
  type AddMode,
  type AddTarget,
  type NameDialogBase,
  type NameDialogState,
} from "./showcase-screen";
import type DomainTypes from "../types/domain";
import showcaseTreeModule from "./showcase-tree";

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

interface UseShowcaseDialogEffectsOptions {
  readonly duplicateReturnNodeIdRef: { readonly current: number | undefined };
  readonly duplicateSourceId: number | undefined;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly siblingTrayNodeId: number | undefined;
  readonly siblingTrayReturnNodeIdRef: { readonly current: number | undefined };
}

interface UseShowcaseDialogDerivedOptions {
  readonly categories: readonly DomainTypes.Category[];
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly moveTargetId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly replaceNodeId: number | undefined;
  readonly showcaseId: number;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly siblingTrayNodeId: number | undefined;
}

// Every overlay the canvas can open, and the return refs that restore focus
// When it closes. The writes stay with the tree actions; this hook only owns
// What is open and what the dialog needs to render.
const { findNodeById, showcaseCardSelector } = showcaseScreenModule,
  { isNoteNode } = showcaseTreeModule,
  ADD_CATEGORY_DIALOG: NameDialogBase = {
    initialValue: "",
    label: "Category name",
    submitLabel: "Add category",
    subtitle:
      "Reuse a category from the pool or type a new name; Add category places it in the showcase.",
    suggestionsLabel: "Category suggestions",
    title: "New category",
  },
  renameTitleText = function renameTitleText(isCategory: boolean): string {
    if (isCategory) {
      return "category";
    }
    return "grouping";
  },
  renameSubtitle = function renameSubtitle(isCategory: boolean): string {
    if (isCategory) {
      return "Pick a category from the pool or type a new name. Only this showcase changes.";
    }
    return "The new name is saved immediately.";
  },
  renameSuggestionsLabel = function renameSuggestionsLabel(
    isCategory: boolean,
  ): string | undefined {
    if (isCategory) {
      return "Category suggestions";
    }
    return undefined;
  },
  resolveRenameDialog = function resolveRenameDialog(
    node: DomainTypes.ShowcaseNode,
  ): NameDialogState {
    const isCategory = node.node_type === "category";

    return {
      initialValue: node.name ?? "",
      kind: "rename",
      label: "Name",
      node,
      submitLabel: "Save name",
      subtitle: renameSubtitle(isCategory),
      suggestionsLabel: renameSuggestionsLabel(isCategory),
      title: `Rename ${renameTitleText(isCategory)}`,
    };
  },
  resolveNameDialogSuggestions = function resolveNameDialogSuggestions(
    nameDialog: NameDialogState | undefined,
    availableCategories: readonly DomainTypes.Category[],
  ): readonly DomainTypes.Category[] {
    if (!nameDialog) {
      return [];
    }
    if (
      nameDialog.kind === "add-category" ||
      nameDialog.node.node_type === "category"
    ) {
      return availableCategories;
    }
    return nameDialog.suggestions ?? [];
  },
  findNodeForDialog = function findNodeForDialog(
    nodes: readonly DomainTypes.ShowcaseNode[],
    id: number | undefined,
  ): DomainTypes.ShowcaseNode | undefined {
    if (id === undefined) {
      return undefined;
    }
    return findNodeById(nodes, id);
  },
  useShowcaseDialogState = function useShowcaseDialogState(
    onDeleteSuggestion: UseShowcaseDialogsOptions["onDeleteSuggestion"],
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
    duplicateReturnNodeIdRef: RefObject<number | undefined>;
    duplicateSourceId: number | undefined;
    editShellId: number | undefined;
    moveTargetId: number | undefined;
    nameDialog: NameDialogState | undefined;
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
    replaceNodeId: number | undefined;
    setAddTarget: Dispatch<SetStateAction<AddTarget | undefined>>;
    setEditShellId: Dispatch<SetStateAction<number | undefined>>;
    setMoveTargetId: Dispatch<SetStateAction<number | undefined>>;
    setNameDialog: Dispatch<SetStateAction<NameDialogState | undefined>>;
    setReplaceNodeId: Dispatch<SetStateAction<number | undefined>>;
    setSiblingTrayNodeId: Dispatch<SetStateAction<number | undefined>>;
    siblingTrayNodeId: number | undefined;
    siblingTrayReturnNodeIdRef: RefObject<number | undefined>;
  } {
    // The merged add dialog's insertion point. `parent` is the container whose
    // Grid the add tile or item menu belongs to; `afterId` undefined means append.
    const [addTarget, setAddTarget] = useState<AddTarget | undefined>(),
      // A catalog shell or note card waiting for the one library note that
      // Replaces it in place.
      [replaceNodeId, setReplaceNodeId] = useState<number | undefined>(),
      // The Note card whose Compare tray is open.
      [siblingTrayNodeId, setSiblingTrayNodeId] = useState<
        number | undefined
      >(),
      siblingTrayReturnNodeIdReference = useRef<number | undefined>(undefined),
      // The name dialog: adding a grouping after an item, or renaming a node.
      [nameDialog, setNameDialog] = useState<NameDialogState | undefined>(),
      // The catalog shell whose metadata is being edited.
      [editShellId, setEditShellId] = useState<number | undefined>(),
      // The card whose "Move into…" dialog is open.
      [moveTargetId, setMoveTargetId] = useState<number | undefined>(),
      // The Category or Grouping whose subtree is being copied to another Showcase.
      [duplicateSourceId, setDuplicateSourceId] = useState<
        number | undefined
      >(),
      // Card whose menu opened the duplicate dialog; it takes focus back on close.
      duplicateReturnNodeIdReference = useRef<number | undefined>(undefined),
      closeSiblingTray = function closeSiblingTray(): void {
        setSiblingTrayNodeId(undefined);
      },
      openAdd = function openAdd(
        parent: DomainTypes.ShowcaseNode | undefined,
        afterId?: number,
        mode: AddMode = "notes",
      ): void {
        if (!parent) {
          return;
        }

        setAddTarget({ afterId, mode, parent });
      },
      openAddCategory = function openAddCategory(): void {
        setNameDialog({
          ...ADD_CATEGORY_DIALOG,
          kind: "add-category",
          onDeleteSuggestion,
        });
      },
      // The item menu's three "add … after" actions share this: one dialog, each
      // On its own tab, anchored after the item the menu was opened from.
      addAfter = (
        mode: AddMode,
      ): ((
        parent: DomainTypes.ShowcaseNode | undefined,
        node?: DomainTypes.ShowcaseNode,
      ) => void) => {
        const returnValue = (
          parent: DomainTypes.ShowcaseNode | undefined,
          node?: DomainTypes.ShowcaseNode,
        ): void => {
          openAdd(parent, node?.id ?? undefined, mode);
        };
        return returnValue;
      },
      openRename = function openRename(node: DomainTypes.ShowcaseNode): void {
        setNameDialog(resolveRenameDialog(node));
      },
      openDuplicate = function openDuplicate(
        node: DomainTypes.ShowcaseNode,
      ): void {
        duplicateReturnNodeIdReference.current = node.id;
        setDuplicateSourceId(node.id);
      },
      closeDuplicate = function closeDuplicate(): void {
        setDuplicateSourceId(undefined);
      },
      openReplaceFinder = function openReplaceFinder(
        node: DomainTypes.ShowcaseNode,
      ): void {
        setReplaceNodeId(node.id);
      },
      openSiblingTray = function openSiblingTray(
        node: DomainTypes.ShowcaseNode | undefined,
      ): void {
        if (!node || !isNoteNode(node) || !node.note) {
          return;
        }

        siblingTrayReturnNodeIdReference.current = node.id;
        setSiblingTrayNodeId(node.id);
      },
      browseAllSiblings = function browseAllSiblings(
        node: DomainTypes.ShowcaseNode,
      ): void {
        // The picker takes focus, so the tray must not pull it back to the chip.
        siblingTrayReturnNodeIdReference.current = undefined;
        setSiblingTrayNodeId(undefined);
        setReplaceNodeId(node.id);
      };

    return {
      addAfter,
      addTarget,
      browseAllSiblings,
      closeDuplicate,
      closeSiblingTray,
      duplicateReturnNodeIdRef: duplicateReturnNodeIdReference,
      duplicateSourceId,
      editShellId,
      moveTargetId,
      nameDialog,
      openAdd,
      openAddCategory,
      openDuplicate,
      openRename,
      openReplaceFinder,
      openSiblingTray,
      replaceNodeId,
      setAddTarget,
      setEditShellId,
      setMoveTargetId,
      setNameDialog,
      setReplaceNodeId,
      setSiblingTrayNodeId,
      siblingTrayNodeId,
      siblingTrayReturnNodeIdRef: siblingTrayReturnNodeIdReference,
    };
  },
  useShowcaseDialogEffects = function useShowcaseDialogEffects({
    duplicateReturnNodeIdRef,
    duplicateSourceId,
    sectionRef,
    siblingTrayNodeId,
    siblingTrayReturnNodeIdRef,
  }: UseShowcaseDialogEffectsOptions): void {
    // Closing the duplicate dialog returns focus to the menu trigger that opened
    // It, so keyboard flow is not lost with the overlay.
    useEffect(() => {
      if (duplicateSourceId !== undefined) {
        return;
      }

      const nodeId = duplicateReturnNodeIdRef.current;

      if (nodeId === undefined) {
        return;
      }

      Reflect.set(duplicateReturnNodeIdRef, "current", undefined);

      {
        const card = sectionRef.current?.querySelector<HTMLElement>(
            showcaseCardSelector(nodeId),
          ),
          // The menu trigger is the card's sibling, not a descendant.
          trigger = card?.parentElement?.querySelector<HTMLElement>(
            ".showcase-item-menu-trigger",
          );

        (trigger ?? card)?.focus();
      }
    }, [duplicateReturnNodeIdRef, duplicateSourceId, sectionRef]);

    // Closing the tray returns focus to the chip that opened it. After a
    // Replacement the chip is still there (the old Note became a sibling), but a
    // Count that dropped to zero falls back to the card itself. Browse all notes
    // Clears the return id so the picker keeps focus.
    useEffect(() => {
      if (siblingTrayNodeId !== undefined) {
        return;
      }

      const nodeId = siblingTrayReturnNodeIdRef.current;

      if (nodeId === undefined) {
        return;
      }

      Reflect.set(siblingTrayReturnNodeIdRef, "current", undefined);
      requestAnimationFrame(() => {
        const cell = sectionRef.current?.querySelector<HTMLElement>(
          `.showcase-catalog-cell[data-showcase-node-id="${CSS.escape(String(nodeId))}"]`,
        );
        (
          cell?.querySelector<HTMLElement>(
            '[data-showcase-focus="siblings"]',
          ) ?? cell?.querySelector<HTMLElement>(".showcase-card")
        )?.focus();
      });
    }, [sectionRef, siblingTrayNodeId, siblingTrayReturnNodeIdRef]);
  },
  showcaseDialogDerived = function showcaseDialogDerived({
    categories,
    duplicateSourceId,
    editShellId,
    moveTargetId,
    nameDialog,
    nodes,
    replaceNodeId,
    showcaseId,
    showcases,
    siblingTrayNodeId,
  }: UseShowcaseDialogDerivedOptions): {
    duplicateSourceNode: DomainTypes.ShowcaseNode | undefined;
    editShellNode: DomainTypes.ShowcaseNode | undefined;
    moveTargetNode: DomainTypes.ShowcaseNode | undefined;
    nameDialogSuggestions: readonly DomainTypes.Category[];
    otherShowcases: DomainTypes.Showcase[];
    replaceNode: DomainTypes.ShowcaseNode | undefined;
    siblingTrayNode: DomainTypes.ShowcaseNode | undefined;
  } {
    const replaceNode = findNodeForDialog(nodes, replaceNodeId),
      siblingTrayNode = findNodeForDialog(nodes, siblingTrayNodeId),
      editShellNode = findNodeForDialog(nodes, editShellId),
      moveTargetNode = findNodeForDialog(nodes, moveTargetId),
      duplicateSourceNode = findNodeForDialog(nodes, duplicateSourceId),
      otherShowcases = showcases.filter((entry) => entry.id !== showcaseId),
      placedCategoryIds = new Set(
        nodes
          .map((node) => node.category_id)
          .filter((categoryId) => categoryId !== undefined),
      ),
      placedCategoryNames = new Set(
        nodes
          .filter((node) => node.node_type === "category")
          .map((node) => (node.name ?? "").toLowerCase()),
      ),
      availableCategories = categories.filter((category) => {
        const isReturnValue =
          !placedCategoryIds.has(category.id) &&
          !placedCategoryNames.has(category.name.toLowerCase());
        return isReturnValue;
      }),
      // A category name field is a pool picker, whether it creates or renames; a
      // Grouping name field has no pool. Read live so the delete action updates it.
      nameDialogSuggestions = resolveNameDialogSuggestions(
        nameDialog,
        availableCategories,
      );

    return {
      duplicateSourceNode,
      editShellNode,
      moveTargetNode,
      nameDialogSuggestions,
      otherShowcases,
      replaceNode,
      siblingTrayNode,
    };
  },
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

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.

export default useShowcaseDialogs;
