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
  initialValue: "",
  label: "Category name",
  submitLabel: "Add category",
  subtitle:
    "Reuse a category from the pool or type a new name; Add category places it in the showcase.",
  suggestionsLabel: "Category suggestions",
  title: "New category",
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
  // Grid the add tile or item menu belongs to; `afterId` undefined means append.
  const [addTarget, setAddTarget] = useState<AddTarget | undefined>(undefined),
    // A catalog shell or note card waiting for the one library note that
    // Replaces it in place.
    [replaceNodeId, setReplaceNodeId] = useState<number | undefined>(undefined),
    // The Note card whose Compare tray is open.
    [siblingTrayNodeId, setSiblingTrayNodeId] = useState<number | undefined>(
      undefined,
    ),
    siblingTrayReturnNodeIdRef = useRef<number | undefined>(undefined),
    // The name dialog: adding a grouping after an item, or renaming a node.
    [nameDialog, setNameDialog] = useState<NameDialogState | undefined>(
      undefined,
    ),
    // The catalog shell whose metadata is being edited.
    [editShellId, setEditShellId] = useState<number | undefined>(undefined),
    // The card whose "Move into…" dialog is open.
    [moveTargetId, setMoveTargetId] = useState<number | undefined>(undefined),
    // The Category or Grouping whose subtree is being copied to another Showcase.
    [duplicateSourceId, setDuplicateSourceId] = useState<number | undefined>(
      undefined,
    ),
    // Card whose menu opened the duplicate dialog; it takes focus back on close.
    duplicateReturnNodeIdRef = useRef<number | undefined>(undefined);

  let openAdd = function openAdd(
      parent: ShowcaseNode | undefined,
      afterId?: number,
      mode: AddMode = "notes",
    ) {
      if (!parent) {
        return;
      }

      setAddTarget({ afterId, mode, parent });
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
      (parent: ShowcaseNode | undefined, node?: ShowcaseNode) =>
        openAdd(parent, node?.id ?? undefined, mode);

    let openRename = function openRename(node: ShowcaseNode) {
        const isCategory = node.node_type === "category";
        let titleText, subtitleValue, suggestionsLabelValue;
        if (isCategory) {
          titleText = "category";
        } else {
          titleText = "grouping";
        }

        if (isCategory) {
          subtitleValue =
            "Pick a category from the pool or type a new name. Only this showcase changes.";
        } else {
          subtitleValue = "The new name is saved immediately.";
        }

        if (isCategory) {
          suggestionsLabelValue = "Category suggestions";
        } else {
          suggestionsLabelValue = undefined;
        }
        setNameDialog({
          initialValue: node.name ?? "",
          kind: "rename",
          label: "Name",
          node,
          submitLabel: "Save name",
          subtitle: subtitleValue,
          suggestionsLabel: suggestionsLabelValue,
          title: `Rename ${titleText}`,
        });
      },
      openDuplicate = function openDuplicate(node: ShowcaseNode) {
        duplicateReturnNodeIdRef.current = node.id;
        setDuplicateSourceId(node.id);
      },
      closeDuplicate = function closeDuplicate() {
        setDuplicateSourceId(undefined);
      },
      openReplaceFinder = function openReplaceFinder(node: ShowcaseNode) {
        setReplaceNodeId(node.id);
      };

    {
      const closeSiblingTray = useCallback(() => {
        setSiblingTrayNodeId(undefined);
      }, []);

      let openSiblingTray = function openSiblingTray(
          node: ShowcaseNode | undefined,
        ) {
          if (!node || !isNoteNode(node) || !node.note) {
            return;
          }

          siblingTrayReturnNodeIdRef.current = node.id;
          setSiblingTrayNodeId(node.id);
        },
        browseAllSiblings = function browseAllSiblings(node: ShowcaseNode) {
          // The picker takes focus, so the tray must not pull it back to the chip.
          siblingTrayReturnNodeIdRef.current = undefined;
          setSiblingTrayNodeId(undefined);
          setReplaceNodeId(node.id);
        };

      // Closing the duplicate dialog returns focus to the menu trigger that opened
      // It, so keyboard flow is not lost with the overlay.
      useEffect(() => {
        if (duplicateSourceId != undefined) {
          return;
        }

        const nodeId = duplicateReturnNodeIdRef.current;

        if (nodeId == undefined) {
          return;
        }

        duplicateReturnNodeIdRef.current = undefined;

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
        if (siblingTrayNodeId != undefined) {
          return;
        }

        const nodeId = siblingTrayReturnNodeIdRef.current;

        if (nodeId == undefined) {
          return;
        }

        siblingTrayReturnNodeIdRef.current = undefined;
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
        const maybeFindNode = function maybeFindNode(
            id: number | undefined,
          ): ShowcaseNode | undefined {
            if (id == undefined) {
              return undefined;
            }
            return findNodeById(nodes, id);
          },
          replaceNode = maybeFindNode(replaceNodeId),
          siblingTrayNode = maybeFindNode(siblingTrayNodeId),
          editShellNode = maybeFindNode(editShellId),
          moveTargetNode = maybeFindNode(moveTargetId),
          duplicateSourceNode = maybeFindNode(duplicateSourceId),
          otherShowcases = useMemo(
            () => showcases.filter((entry) => entry.id !== showcaseId),
            [showcaseId, showcases],
          ),
          placedCategoryIds = new Set(
            nodes
              .map((node) => node.category_id)
              .filter((categoryId) => categoryId != undefined),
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
          );
        // A category name field is a pool picker, whether it creates or renames; a
        // Grouping name field has no pool. Read live so the delete action updates it.
        let nameDialogSuggestions: Category[];
        if (!nameDialog) {
          nameDialogSuggestions = [];
        } else {
          if (
            nameDialog.kind === "add-category" ||
            nameDialog.node.node_type === "category"
          ) {
            nameDialogSuggestions = availableCategories;
          } else {
            nameDialogSuggestions = nameDialog.suggestions ?? [];
          }
        }

        return {
          addAfter,
          addTarget,
          browseAllSiblings,
          closeDuplicate,
          closeSiblingTray,
          duplicateSourceId,
          duplicateSourceNode,
          editShellId,
          editShellNode,
          moveTargetId,
          moveTargetNode,
          nameDialog,
          nameDialogSuggestions,
          openAdd,
          openAddCategory,
          openDuplicate,
          openRename,
          openReplaceFinder,
          openSiblingTray,
          otherShowcases,
          replaceNode,
          replaceNodeId,
          setAddTarget,
          setEditShellId,
          setMoveTargetId,
          setNameDialog,
          setReplaceNodeId,
          setSiblingTrayNodeId,
          siblingTrayNode,
          siblingTrayNodeId,
        };
      }
    }
  }
};

export type ShowcaseDialogs = ReturnType<typeof useShowcaseDialogs>;
