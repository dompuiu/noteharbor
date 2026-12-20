import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import { findNodeById, showcaseCardSelector } from "./showcaseScreen";
import type {
  AddMode,
  AddTarget,
  NameDialogBase,
  NameDialogState,
} from "./showcaseScreen";
import { isNoteNode } from "./showcaseTree";
import type { Category, Showcase, ShowcaseNode } from "../types/domain";

interface UseShowcaseDialogsOptions {
  categories: Category[];
  nodes: ShowcaseNode[];
  showcases: Showcase[];
  showcaseId: number;
  sectionRef: RefObject<HTMLElement | null>;
  onDeleteSuggestion: (category: Category) => Promise<void>;
}

let ADD_CATEGORY_DIALOG: NameDialogBase = {
  title: "New category",
  subtitle:
    "Reuse a category from the pool or type a new name; Add category places it in the showcase.",
  label: "Category name",
  initialValue: "",
  submitLabel: "Add category",
  suggestionsLabel: "Category suggestions",
};

// Every overlay the canvas can open, and the return refs that restore focus
// When it closes. The writes stay with the tree actions; this hook only owns
// What is open and what the dialog needs to render.
export const useShowcaseDialogs = function useShowcaseDialogs({
  categories,
  nodes,
  showcases,
  showcaseId,
  sectionRef,
  onDeleteSuggestion,
}: UseShowcaseDialogsOptions) {
  // The merged add dialog's insertion point. `parent` is the container whose
  // Grid the add tile or item menu belongs to; `afterId` null means append.
  const [addTarget, setAddTarget] = useState<AddTarget | null>(null),
    // A catalog shell or note card waiting for the one library note that
    // Replaces it in place.
    [replaceNodeId, setReplaceNodeId] = useState<number | null>(null),
    // The Note card whose Compare tray is open.
    [siblingTrayNodeId, setSiblingTrayNodeId] = useState<number | null>(null),
    siblingTrayReturnNodeIdRef = useRef<number | null>(null),
    // The name dialog: adding a grouping after an item, or renaming a node.
    [nameDialog, setNameDialog] = useState<NameDialogState | null>(null),
    // The catalog shell whose metadata is being edited.
    [editShellId, setEditShellId] = useState<number | null>(null),
    // The card whose "Move into…" dialog is open.
    [moveTargetId, setMoveTargetId] = useState<number | null>(null),
    // The Category or Grouping whose subtree is being copied to another Showcase.
    [duplicateSourceId, setDuplicateSourceId] = useState<number | null>(null),
    // Card whose menu opened the duplicate dialog; it takes focus back on close.
    duplicateReturnNodeIdRef = useRef<number | null>(null);

  let openAdd = function openAdd(
      parent: ShowcaseNode | null,
      afterId: number | null = null,
      mode: AddMode = "notes",
    ) {
      if (!parent) {
        return;
      }

      setAddTarget({ parent, afterId, mode });
    },
    openAddCategory = function openAddCategory() {
      setNameDialog({
        ...ADD_CATEGORY_DIALOG,
        kind: "add-category",
        onDeleteSuggestion,
      });
    };

  // The item menu's three "add … after" actions share this: one dialog, each
  // On its own tab, anchored after the item the menu was opened from.
  {
    const addAfter =
      (mode: AddMode) =>
      (parent: ShowcaseNode | null, node?: ShowcaseNode | null) =>
        openAdd(parent, node?.id ?? null, mode);

    let openRename = function openRename(node: ShowcaseNode) {
        const isCategory = node.node_type === "category";
        setNameDialog({
          kind: "rename",
          node,
          title: `Rename ${isCategory ? "category" : "grouping"}`,
          subtitle: isCategory
            ? "Pick a category from the pool or type a new name. Only this showcase changes."
            : "The new name is saved immediately.",
          label: "Name",
          initialValue: node.name ?? "",
          submitLabel: "Save name",
          suggestionsLabel: isCategory ? "Category suggestions" : undefined,
        });
      },
      openDuplicate = function openDuplicate(node: ShowcaseNode) {
        duplicateReturnNodeIdRef.current = node.id;
        setDuplicateSourceId(node.id);
      },
      closeDuplicate = function closeDuplicate() {
        setDuplicateSourceId(null);
      },
      openReplaceFinder = function openReplaceFinder(node: ShowcaseNode) {
        setReplaceNodeId(node.id);
      };

    {
      const closeSiblingTray = useCallback(() => {
        setSiblingTrayNodeId(null);
      }, []);

      let openSiblingTray = function openSiblingTray(
          node: ShowcaseNode | null,
        ) {
          if (!node || !isNoteNode(node) || !node.note) {
            return;
          }

          siblingTrayReturnNodeIdRef.current = node.id;
          setSiblingTrayNodeId(node.id);
        },
        browseAllSiblings = function browseAllSiblings(node: ShowcaseNode) {
          // The picker takes focus, so the tray must not pull it back to the chip.
          siblingTrayReturnNodeIdRef.current = null;
          setSiblingTrayNodeId(null);
          setReplaceNodeId(node.id);
        };

      // Closing the duplicate dialog returns focus to the menu trigger that opened
      // It, so keyboard flow is not lost with the overlay.
      useEffect(() => {
        if (duplicateSourceId != null) {
          return;
        }

        const nodeId = duplicateReturnNodeIdRef.current;

        if (nodeId == null) {
          return;
        }

        duplicateReturnNodeIdRef.current = null;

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
      }, [duplicateSourceId, sectionRef]);

      // Closing the tray returns focus to the chip that opened it. After a
      // Replacement the chip is still there (the old Note became a sibling), but a
      // Count that dropped to zero falls back to the card itself. Browse all notes
      // Clears the return id so the picker keeps focus.
      useEffect(() => {
        if (siblingTrayNodeId != null) {
          return;
        }

        const nodeId = siblingTrayReturnNodeIdRef.current;

        if (nodeId == null) {
          return;
        }

        siblingTrayReturnNodeIdRef.current = null;
        requestAnimationFrame(() => {
          const cell = sectionRef.current?.querySelector<HTMLElement>(
            `.showcase-catalog-cell[data-showcase-node-id="${nodeId}"]`,
          );
          (
            cell?.querySelector<HTMLElement>(
              '[data-showcase-focus="siblings"]',
            ) ?? cell?.querySelector<HTMLElement>(".showcase-card")
          )?.focus();
        });
      }, [sectionRef, siblingTrayNodeId]);

      {
        const replaceNode =
            replaceNodeId == null ? null : findNodeById(nodes, replaceNodeId),
          siblingTrayNode =
            siblingTrayNodeId == null
              ? null
              : findNodeById(nodes, siblingTrayNodeId),
          editShellNode =
            editShellId == null ? null : findNodeById(nodes, editShellId),
          moveTargetNode =
            moveTargetId == null ? null : findNodeById(nodes, moveTargetId),
          duplicateSourceNode =
            duplicateSourceId == null
              ? null
              : findNodeById(nodes, duplicateSourceId),
          otherShowcases = useMemo(
            () => showcases.filter((entry) => entry.id !== showcaseId),
            [showcaseId, showcases],
          ),
          placedCategoryIds = new Set(
            nodes
              .map((node) => node.category_id)
              .filter((categoryId) => categoryId != null),
          ),
          placedCategoryNames = new Set(
            nodes
              .filter((node) => node.node_type === "category")
              .map((node) => String(node.name ?? "").toLowerCase()),
          ),
          availableCategories = categories.filter(
            (category) =>
              !placedCategoryIds.has(category.id) &&
              !placedCategoryNames.has(String(category.name).toLowerCase()),
          ),
          // A category name field is a pool picker, whether it creates or renames; a
          // Grouping name field has no pool. Read live so the delete action updates it.
          nameDialogSuggestions = !nameDialog
            ? []
            : nameDialog.kind === "add-category" ||
                nameDialog.node.node_type === "category"
              ? availableCategories
              : (nameDialog.suggestions ?? []);

        return {
          addTarget,
          setAddTarget,
          replaceNodeId,
          setReplaceNodeId,
          siblingTrayNodeId,
          setSiblingTrayNodeId,
          nameDialog,
          setNameDialog,
          editShellId,
          setEditShellId,
          moveTargetId,
          setMoveTargetId,
          duplicateSourceId,
          replaceNode,
          siblingTrayNode,
          editShellNode,
          moveTargetNode,
          duplicateSourceNode,
          otherShowcases,
          nameDialogSuggestions,
          openAdd,
          openAddCategory,
          addAfter,
          openRename,
          openDuplicate,
          closeDuplicate,
          openReplaceFinder,
          closeSiblingTray,
          openSiblingTray,
          browseAllSiblings,
        };
      }
    }
  }
};

export type ShowcaseDialogs = ReturnType<typeof useShowcaseDialogs>;
