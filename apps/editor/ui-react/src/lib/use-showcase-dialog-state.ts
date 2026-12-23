import type { AddMode, AddTarget, NameDialogState } from "./showcase-screen";
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import showcaseDialogHelpersModule from "./showcase-dialog-helpers";
import showcaseTreeModule from "./showcase-tree";

const { ADD_CATEGORY_DIALOG, resolveRenameDialog } =
    showcaseDialogHelpersModule,
  { isNoteNode } = showcaseTreeModule,
  useShowcaseDialogState = function useShowcaseDialogState(
    onDeleteSuggestion: (category: DomainTypes.Category) => Promise<void>,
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
  useShowcaseDialogStateModule = {
    useShowcaseDialogState,
  };

export default useShowcaseDialogStateModule;
