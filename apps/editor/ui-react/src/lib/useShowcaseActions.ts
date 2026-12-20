import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { useNavigate } from "react-router-dom";
import {
  createCatalogEntry,
  createShowcaseNode,
  deleteNode,
  getShowcaseTree,
  duplicateNode,
  moveNode,
  reorderNodes,
  replaceCatalogEntryWithNote,
  updateCatalogEntry,
  updateNode,
  updateNote,
} from "./api";
import {
  errorText,
  findNodeById,
  focusShowcaseControl,
  noteOwnershipPayload,
} from "./showcaseScreen";
import type { ShowcaseDialogs } from "./useShowcaseDialogs";
import type { CardFilter } from "./showcaseScreen";
import type { ShowcaseTree } from "./useShowcaseTree";
import {
  appendPositionFor,
  findNodeIdForNote,
  findNodeIdPath,
  findParentId,
  isCatalogEntry,
  moveNodeTree,
  noteOwnedInTree,
  removeNodeTree,
  reorderNodeTree,
  setNoteOwned,
  showcaseNodeLabel,
} from "./showcaseTree";
import { showcaseNodeSearch } from "./routes";
import {
  showcaseNoteDisplayParts,
  showcaseNoteTitleParts,
} from "./showcaseNoteLabels";
import type { ToastHandle } from "../types/ui";
import type {
  CatalogEntry,
  Note,
  Showcase,
  ShowcaseNode,
} from "../types/domain";
import type { ShowcaseNodePayload, ShowcaseNodesPayload } from "../types/api";

interface UseShowcaseActionsOptions {
  showcaseId: number;
  showcases: Showcase[];
  refreshShowcases?: () => Promise<void>;
  confirm: (options: {
    title: string;
    body: string;
    confirmLabel?: string;
    cancelLabel?: string;
  }) => Promise<boolean>;
  toastHost: RefObject<ToastHandle | null> | undefined;
  sectionRef: RefObject<HTMLElement | null>;
  tree: ShowcaseTree;
  dialogs: ShowcaseDialogs;
  urlDrillIds: number[];
  displayNode: ShowcaseNode | undefined;
  loading: boolean;
  cardFilter: CardFilter;
}

// Every write the canvas makes to the tree, grouped by the card it operates
// On. The tree hook owns loading and shared patches; the dialogs hook owns what
// Is open; this hook turns a menu or dialog choice into one request and one
// Toast.
export const useShowcaseActions = function useShowcaseActions(
  options: UseShowcaseActionsOptions,
) {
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
    ownershipFocusRef = useRef<
      | {
          nodeId: number | undefined;
          role: "check" | "ownership";
        }
      | undefined
    >(undefined),
    {
      addTarget,
      nameDialog,
      replaceNodeId,
      setReplaceNodeId,
      editShellId,
      duplicateSourceId,
      siblingTrayNodeId,
      setSiblingTrayNodeId,
    } = dialogs;

  let handleAddCategory = async function handleAddCategory(name: string) {
      const trimmed = String(name).trim();

      if (!trimmed) {
        throw new Error("Category name is required.");
      }

      {
        const match = categories.find(
            (entry) => entry.name.toLowerCase() === trimmed.toLowerCase(),
          ),
          alreadyPlaced = nodes.some((entry) => {
            if (match) {
              return entry.category_id === match.id;
            }
            return (
              entry.node_type === "category" &&
              String(entry.name ?? "").toLowerCase() === trimmed.toLowerCase()
            );
          });

        if (alreadyPlaced) {
          throw new Error("This category is already in the showcase.");
        }

        {
          let node, value;

          if (match) {
            value = { category_id: match.id, type: "category" };
          } else {
            value = { name: trimmed, type: "category" };
          }
          ({ node } = (await createShowcaseNode(
            showcaseId,
            value,
          )) as ShowcaseNodePayload);
          setNodes((current) => [...current, node]);
        }
      }
      setActionError("");

      await refreshCategoryPool();
      refreshShowcases?.().catch(() => {});
    },
    handleReorder = async function handleReorder(
      parentId: number | undefined,
      orderedIds: number[],
    ) {
      const previous = nodesRef.current;

      setNodes((current) => reorderNodeTree(current, parentId, orderedIds));

      try {
        await reorderNodes(showcaseId, parentId, orderedIds);
        setActionError("");
      } catch (error) {
        setNodes(previous);
        reportActionError(error, "Could not reorder the items.");
      }
    },
    // Client-side mirror of the move endpoint's placement rules. It keeps an
    // Impossible move from touching the canvas at all; the server stays the
    // Authority for anything this cannot see.
    movePlacementError = function movePlacementError(
      sourceId: number,
      parentId: number | undefined,
    ) {
      const source = findNodeById(nodesRef.current, sourceId);

      if (!source) {
        return "The card is no longer here.";
      }

      if (source.node_type === "category" && parentId != undefined) {
        return "A category placement stays at the top level.";
      }

      if (source.node_type !== "category" && parentId == undefined) {
        return "That card needs a category or grouping.";
      }

      if (parentId != undefined) {
        const parent = findNodeById(nodesRef.current, parentId);

        if (
          !parent ||
          (parent.node_type !== "grouping" && parent.node_type !== "category")
        ) {
          return "That level can't hold items.";
        }

        if (
          parent.id === sourceId ||
          findNodeIdPath(nodesRef.current, parent.id).includes(sourceId)
        ) {
          return "A grouping can't move inside itself.";
        }
      }

      return "";
    };

  // Reparent one card. The optimistic tree move lands first; a failed write
  // Restores the previous tree so the canvas never claims an order the server
  // Did not accept. `position` is the final zero-based sibling index.
  {
    const handleMoveNode = async (
      sourceId: number,
      parentId: number | undefined,
      position: number,
      { silent = false }: { silent?: boolean } = {},
    ) => {
      const previous = nodesRef.current,
        source = findNodeById(previous, sourceId);
      let destination, placementError;
      if (parentId == undefined) {
        destination = undefined;
      } else {
        destination = findNodeById(previous, parentId);
      }

      placementError = movePlacementError(sourceId, parentId);

      if (!source) {
        return false;
      }

      if (placementError) {
        setActionError(placementError);
        setAnnouncement(`Move refused. ${placementError}`);
        toastHost?.current?.show(placementError, "danger");
        return false;
      }

      {
        const previousParentId: number | undefined = findParentId(
          previous,
          sourceId,
        );
        let previousSiblings: ShowcaseNode[], previousIndex;
        if (previousParentId == undefined) {
          previousSiblings = previous;
        } else {
          previousSiblings =
            findNodeById(previous, previousParentId)?.children ?? [];
        }

        previousIndex = previousSiblings.findIndex(
          (node) => node.id === sourceId,
        );

        setNodes((current) =>
          moveNodeTree(current, sourceId, parentId, position),
        );

        try {
          await moveNode(sourceId, parentId, position);
          setActionError("");

          if (silent) {
            setAnnouncement("Move undone.");
            return true;
          }

          let message, text;

          if (destination) {
            text = `into “${destination.name}”`;
          } else {
            text = "to the top level";
          }
          message = `Moved “${showcaseNodeLabel(source)}” ${text}.`;
          setAnnouncement(message);
          toastHost?.current?.show(message, "success", {
            label: "Undo",
            onClick: () => {
              void handleMoveNode(sourceId, previousParentId, previousIndex, {
                silent: true,
              });
            },
          });

          if (parentId != undefined) {
            focusShowcaseControl(
              sectionRef,
              `[data-showcase-node-id="${parentId}"]`,
            );
          }

          return true;
        } catch (error) {
          setNodes(previous);
          reportActionError(error, "Could not move the item.");
          return false;
        }
      }
    };

    // The menu's one-level step out. A card inside a grouping lands at the end
    // Of its grandparent (the grouping's category, or the grouping above it);
    // Categories and cards already on a level have nothing to step out of, so
    // Their menu never offers it.
    let handleMoveOut = function handleMoveOut(node: ShowcaseNode) {
        const { current } = nodesRef,
          parentId: number | undefined = findParentId(current, node.id);

        if (parentId == undefined) {
          return;
        }

        {
          const parent = findNodeById(current, parentId);

          if (!parent || parent.node_type !== "grouping") {
            return;
          }
        }

        {
          const destinationId: number | undefined = findParentId(
            current,
            parentId,
          );

          if (destinationId == undefined) {
            return;
          }

          {
            const destination = findNodeById(current, destinationId),
              position = appendPositionFor(
                destination?.children ?? [],
                node.id,
              );

            void handleMoveNode(node.id, destinationId, position);
          }
        }
      },
      handleAddNotes = async function handleAddNotes(
        noteIds: number[],
        allNotes: Note[],
      ) {
        if (!addTarget?.parent.id) {
          throw new Error("Notes need a category or grouping.");
        }

        const byId = new Map(allNotes.map((note) => [note.id, note])),
          orderedIds = noteIds.filter(
            (noteId) => Number.isInteger(noteId) && byId.has(noteId),
          );

        if (orderedIds.length === 0) {
          return;
        }

        try {
          const result = (await createShowcaseNode(showcaseId, {
            note_ids: orderedIds,
            parent_id: addTarget.parent.id,
            type: "notes",
          })) as ShowcaseNodesPayload;
          await placeCreated(
            addTarget.parent.id,
            addTarget.afterId,
            result.nodes,
          );
          setActionError("");
        } catch (error) {
          reportActionError(error, "Could not add the notes.");
          throw error;
        }
      },
      handleAddShells = async function handleAddShells(
        entries: CatalogEntry[],
      ) {
        if (!addTarget?.parent.id) {
          throw new Error("A placeholder needs a category or grouping.");
        }

        const created: ShowcaseNode[] = [];

        try {
          for (const entry of entries) {
            const { node } = (await createCatalogEntry(showcaseId, {
              entry,
              parentId: addTarget.parent.id,
            })) as ShowcaseNodePayload;
            created.push(node);
          }

          await placeCreated(addTarget.parent.id, addTarget.afterId, created);
          setActionError("");
        } catch (error) {
          reportActionError(error, "Could not add the placeholders.");
          throw error;
        }
      },
      handleAddGrouping = async function handleAddGrouping(name: string) {
        if (!addTarget?.parent.id) {
          throw new Error("A grouping needs a category or grouping.");
        }

        const { node } = (await createShowcaseNode(showcaseId, {
          name,
          parent_id: addTarget.parent.id,
          type: "grouping",
        })) as ShowcaseNodePayload;
        await placeCreated(addTarget.parent.id, addTarget.afterId, [node]);
        setActionError("");
      },
      submitNameDialog = async function submitNameDialog(trimmed: string) {
        if (!nameDialog) {
          return;
        }

        if (nameDialog.kind === "add-category") {
          await handleAddCategory(trimmed);
          return;
        }

        const target = findNodeById(nodesRef.current, nameDialog.node.id);

        if (!target || trimmed === target.name) {
          return;
        }

        // The dialog owns the error line for a failed rename; adding a banner or
        // Toast here would show the same message twice.
        {
          const { node } = await updateNode(target.id, { name: trimmed });
          replaceServerNode(node);
        }
        setActionError("");

        if (target.node_type === "category") {
          // The rename is already committed; a lagging pool must not read as one.
          await refreshCategoryPool();
          refreshShowcases?.().catch(() => {});
        }
      },
      handleDuplicateNode = async function handleDuplicateNode(
        targetShowcaseId: number,
        parentId?: number,
      ) {
        let source;
        if (duplicateSourceId == undefined) {
          source = undefined;
        } else {
          source = findNodeById(nodesRef.current, duplicateSourceId);
        }

        if (!source) {
          throw new Error("This item is no longer on the canvas.");
        }

        {
          const target = showcases.find(
              (entry) => entry.id === targetShowcaseId,
            ),
            // The copy lives in the target: the source canvas stays exactly as it is.
            // `parentId` is undefined for a Category, and the client omits it there.
            { node } = await duplicateNode(
              source.id,
              targetShowcaseId,
              parentId,
            );
          setActionError("");
          toastHost?.current?.show(
            `Duplicated ${node.name ?? source.name} to ${target?.name ?? "showcase"}`,
            "success",
          );
        }

        // Only a Category copy touches the shared pool.
        if (source.node_type === "category") {
          await refreshCategoryPool();
        }
        refreshShowcases?.().catch(() => {});
      },
      handleMoveCategory = async function handleMoveCategory(
        node: ShowcaseNode,
        direction: number,
      ) {
        const ids = nodesRef.current.map((entry) => entry.id),
          index = ids.indexOf(node.id),
          nextIndex = index + direction;

        if (index === -1 || nextIndex < 0 || nextIndex >= ids.length) {
          return;
        }

        {
          const currentId = ids[index];
          ids[index] = ids[nextIndex];
          ids[nextIndex] = currentId;
        }
        await handleReorder(undefined, ids);
      },
      handleRemove = async function handleRemove(
        node: ShowcaseNode | undefined,
      ) {
        if (!node) {
          return;
        }

        const label = showcaseNodeLabel(node);
        let confirmed, bodyValue;

        if (node.node_type === "grouping") {
          bodyValue =
            "The grouping and everything inside it leave this showcase. The notes stay in their collections.";
        } else {
          bodyValue =
            "The card leaves this showcase. The note stays in its collection.";
        }
        confirmed = await confirm({
          body: bodyValue,
          cancelLabel: "Keep",
          confirmLabel: "Remove",
          title: `Remove “${label}” from this showcase?`,
        });

        if (!confirmed) {
          return;
        }

        {
          const parentId: number | undefined = findParentId(
            nodesRef.current,
            node.id,
          );

          try {
            await deleteNode(node.id);
            setNodes((current) => removeNodeTree(current, node.id));
            setActionError("");
            refreshShowcases?.().catch(() => {});

            const onCurrentPath = urlDrillIds.includes(node.id);

            if (onCurrentPath) {
              void navigate({ search: showcaseNodeSearch(parentId) });
            }
          } catch (error) {
            reportActionError(error, "Could not remove the item.");
          }
        }
      },
      handleSetCover = async function handleSetCover(noteNode: ShowcaseNode) {
        if (!displayNode || displayNode.node_type !== "grouping") {
          return;
        }

        const coverNoteId = noteNode.note_id ?? noteNode.note?.id ?? undefined;

        try {
          const { node } = await updateNode(displayNode.id, {
            cover_note_id: coverNoteId,
          });
          replaceServerNode(node);
          setActionError("");
        } catch (error) {
          reportActionError(error, "Could not set the cover.");
        }
      },
      handleClearCover = async function handleClearCover(
        groupingNode: ShowcaseNode,
      ) {
        try {
          const { node } = await updateNode(groupingNode.id, {
            cover_note_id: undefined,
          });
          replaceServerNode(node);
          setActionError("");
        } catch (error) {
          reportActionError(error, "Could not clear the cover.");
        }
      },
      handleEditShell = async function handleEditShell(
        entries: CatalogEntry[],
      ) {
        let target;
        if (editShellId == undefined) {
          target = undefined;
        } else {
          target = findNodeById(nodesRef.current, editShellId);
        }

        if (!target) {
          return;
        }

        try {
          const { node } = await updateCatalogEntry(
            target.id,
            entries[0] ?? {},
          );
          replaceServerNode(node);
          setActionError("");
        } catch (error) {
          reportActionError(error, "Could not save the placeholder.");
          throw error;
        }
      },
      // A shell converts to a note; a note card swaps the note it presents. Both
      // Keep the node's id, parent, and position. A write that answers 200 without
      // Converting the node is not a success: adopt the server's tree so the canvas
      // Shows what the server actually holds before the mismatch is reported.
      swapNodeNote = async function swapNodeNote(
        nodeId: number,
        noteId: number,
        { fromShell = false }: { fromShell?: boolean } = {},
      ) {
        let node, replaced;
        if (fromShell) {
          ({ node } = await replaceCatalogEntryWithNote(nodeId, noteId));
        } else {
          ({ node } = await updateNode(nodeId, { note_id: noteId }));
        }

        if (node.node_type === "note" && node.note_id === noteId) {
          replaced = node;
        } else {
          replaced = undefined;
        }

        if (!replaced) {
          const tree = await getShowcaseTree(showcaseId).catch(() => undefined);

          if (tree) {
            setNodes(tree.nodes);
            replaced = findNodeById(tree.nodes, nodeId);
          }
        }

        if (
          !replaced ||
          replaced.node_type !== "note" ||
          replaced.note_id !== noteId
        ) {
          let value;
          if (fromShell) {
            value = "The placeholder was not replaced.";
          } else {
            value = "The note was not replaced.";
          }
          throw new Error(value);
        }

        replaceServerNode(replaced);
        return replaced;
      },
      handleReplaceNode = async function handleReplaceNode(noteIds: number[]) {
        let target, noteId;
        if (replaceNodeId == undefined) {
          target = undefined;
        } else {
          target = findNodeById(nodesRef.current, replaceNodeId);
        }

        noteId = noteIds.at(0);

        if (!target || noteId == undefined) {
          return;
        }

        {
          const wasShell = isCatalogEntry(target);

          try {
            await swapNodeNote(target.id, noteId, { fromShell: wasShell });
            setReplaceNodeId(undefined);
            setActionError("");
            refreshShowcases?.().catch(() => {});
            let value;
            if (wasShell) {
              value = "Placeholder replaced with a note.";
            } else {
              value = "Note replaced.";
            }
            toastHost?.current?.show(value, "success");
          } catch (error) {
            let value2;
            if (wasShell) {
              value2 = "Could not replace the shell.";
            } else {
              value2 = "Could not replace the note.";
            }
            reportActionError(error, value2);
            throw error;
          }
        }
      };

    {
      const applyNoteOwnership = async (
        note: Note,
        owned: boolean,
        {
          nodeId,
          announce = true,
        }: { nodeId?: number; announce?: boolean } = {},
      ) => {
        const previous = noteOwnedInTree(nodes, note.id) ?? note.owned,
          targetNodeId: number | undefined =
            nodeId ?? findNodeIdForNote(nodes, note.id),
          label = showcaseNoteDisplayParts(note).join(" · ") || "Note";

        setNodes((current) => setNoteOwned(current, note.id, owned));
        let roleValue: "check" | "ownership";
        if (owned) {
          roleValue = "check";
        } else {
          roleValue = "ownership";
        }
        ownershipFocusRef.current = {
          nodeId: targetNodeId,
          role: roleValue,
        };

        try {
          await updateNote(
            note.id,
            noteOwnershipPayload(note, owned),
            note.collection_id,
          );
          refreshShowcases?.().catch(() => {});

          if (!announce) {
            return;
          }

          let text;
          if (owned) {
            text = "owned";
          } else {
            text = "not owned";
          }
          toastHost?.current?.show(`${label} marked ${text}`, "success", {
            label: "Undo",
            onClick: () => {
              void applyNoteOwnership(note, previous, {
                announce: false,
                nodeId: targetNodeId,
              });
            },
          });
        } catch (error) {
          setNodes((current) => setNoteOwned(current, note.id, previous));
          toastHost?.current?.show(
            errorText(error, "Could not update ownership."),
            "danger",
          );
        }
      };

      let handleOwnershipToggle = function handleOwnershipToggle(
          note: Note | undefined,
          owned: boolean,
          nodeId?: number,
        ) {
          if (note) {
            void applyNoteOwnership(note, owned, { nodeId });
          }
        },
        handleSiblingReplace = async function handleSiblingReplace(
          sibling: Note,
        ) {
          const target = findNodeById(nodesRef.current, siblingTrayNodeId),
            previousNoteId = target?.note_id;

          if (!target || previousNoteId == undefined) {
            return;
          }

          {
            const oldLabel =
                showcaseNoteTitleParts(target.note ?? {}).join(" · ") || "Note",
              newLabel =
                showcaseNoteTitleParts(sibling).join(" · ") || "the sibling";

            try {
              await swapNodeNote(target.id, sibling.id);
              setSiblingTrayNodeId(undefined);
              setActionError("");
              refreshShowcases?.().catch(() => {});
              const undoSwap = () => {
                swapNodeNote(target.id, previousNoteId).catch(
                  (error: unknown) => {
                    toastHost?.current?.show(
                      errorText(error, "Could not undo the replacement."),
                      "danger",
                    );
                  },
                );
              };
              toastHost?.current?.show(
                `Replaced ${oldLabel} with ${newLabel}.`,
                "success",
                {
                  label: "Undo",
                  onClick: undoSwap,
                },
              );
            } catch (error) {
              reportActionError(error, "Could not replace the note.");
            }
          }
        };

      useEffect(() => {
        const target = ownershipFocusRef.current;

        if (!target || target.nodeId == undefined || loading) {
          return;
        }

        ownershipFocusRef.current = undefined;
        {
          const targetSelector =
            `.showcase-catalog-cell[data-showcase-node-id="${target.nodeId}"] ` +
            `[data-showcase-focus="${target.role}"]`;
          let selector;
          if (sectionRef.current?.querySelector(targetSelector)) {
            selector = targetSelector;
          } else {
            selector = `[data-showcase-filter="${cardFilter}"]`;
          }

          focusShowcaseControl(sectionRef, selector);
        }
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
    }
  }
};
