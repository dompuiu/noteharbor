import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type { NavigateFunction } from "react-router-dom";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import routesModule from "./routes";
import showcaseActionHelpersModule from "./showcase-action-helpers";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface ShowcaseItemActionsContext {
  readonly confirm: (options: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly displayNode: DomainTypes.ShowcaseNode | undefined;
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly navigate: NavigateFunction;
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly refreshShowcasesQuietly: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: Dispatch<SetStateAction<string>>;
  readonly setNodes: Dispatch<
    SetStateAction<readonly DomainTypes.ShowcaseNode[]>
  >;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly urlDrillIds: readonly number[];
}

const createShowcaseItemActions = function createShowcaseItemActions(
  context: ShowcaseItemActionsContext,
): {
  handleClearCover: (groupingNode: DomainTypes.ShowcaseNode) => Promise<void>;
  handleDuplicateNode: (
    targetShowcaseId: number,
    parentId?: number,
  ) => Promise<void>;
  handleEditShell: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  handleRemove: (node?: DomainTypes.ShowcaseNode) => Promise<void>;
  handleSetCover: (noteNode: DomainTypes.ShowcaseNode) => Promise<void>;
} {
  const {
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
    } = context,
    { firstCatalogEntry, removedNodeBody } = showcaseActionHelpersModule,
    { deleteNode, duplicateNode, updateCatalogEntry, updateNode } = apiModule,
    { findNodeById } = showcaseScreenModule,
    { findParentId, removeNodeTree, showcaseNodeLabel } = showcaseTreeModule,
    { showcaseNodeSearch } = routesModule,
    findDuplicateSource = function findDuplicateSource():
      | DomainTypes.ShowcaseNode
      | undefined {
      if (duplicateSourceId === undefined) {
        return undefined;
      }

      return findNodeById(nodesRef.current, duplicateSourceId);
    },
    duplicateNodeCopy = async function duplicateNodeCopy(
      source: DomainTypes.ShowcaseNode,
      targetShowcaseId: number,
      parentId: number | undefined,
    ): Promise<DomainTypes.ShowcaseNode> {
      const target = showcases.find((entry) => entry.id === targetShowcaseId),
        // The copy lives in the target: the source canvas stays exactly as it is.
        // `parentId` is undefined for a Category, and the client omits it there.
        { node } = await duplicateNode(source.id, targetShowcaseId, parentId);

      setActionError("");
      toastHost?.current?.show(
        `Duplicated ${node.name ?? source.name} to ${target?.name ?? "showcase"}`,
        "success",
      );

      return node;
    },
    findEditShellNode = function findEditShellNode():
      | DomainTypes.ShowcaseNode
      | undefined {
      if (editShellId === undefined) {
        return undefined;
      }

      return findNodeById(nodesRef.current, editShellId);
    },
    doesConfirmNodeRemoval = async function doesConfirmNodeRemoval(
      node: DomainTypes.ShowcaseNode,
    ): Promise<boolean> {
      const bodyValue = removedNodeBody(node);

      return confirm({
        body: bodyValue,
        cancelLabel: "Keep",
        confirmLabel: "Remove",
        title: `Remove “${showcaseNodeLabel(node)}” from this showcase?`,
      });
    },
    deleteRemovedNode = async function deleteRemovedNode(
      node: DomainTypes.ShowcaseNode,
    ): Promise<void> {
      const parentId: number | undefined = findParentId(
          nodesRef.current,
          node.id,
        ),
        applyDeletedNode = function applyDeletedNode(): void {
          setNodes((current) => removeNodeTree(current, node.id));
          setActionError("");
          void refreshShowcasesQuietly();

          const onCurrentPath = urlDrillIds.includes(node.id);

          if (onCurrentPath) {
            void navigate({ search: showcaseNodeSearch(parentId) });
          }
        };

      try {
        await deleteNode(node.id);
        applyDeletedNode();
      } catch (error) {
        reportActionError(error, "Could not remove the item.");
      }
    },
    handleDuplicateNode = async function handleDuplicateNode(
      targetShowcaseId: number,
      parentId?: number,
    ): Promise<void> {
      const source = findDuplicateSource();

      if (!source) {
        throw new Error("This item is no longer on the canvas.");
      }

      await duplicateNodeCopy(source, targetShowcaseId, parentId);

      // Only a Category copy touches the shared pool.
      if (source.node_type === "category") {
        await refreshCategoryPool();
      }
      void refreshShowcasesQuietly();
    },
    handleRemove = async function handleRemove(
      node?: DomainTypes.ShowcaseNode,
    ): Promise<void> {
      if (!node) {
        return;
      }

      const confirmed = await doesConfirmNodeRemoval(node);

      if (!confirmed) {
        return;
      }

      await deleteRemovedNode(node);
    },
    handleSetCover = async function handleSetCover(
      noteNode: DomainTypes.ShowcaseNode,
    ): Promise<void> {
      if (displayNode?.node_type !== "grouping") {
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
      groupingNode: DomainTypes.ShowcaseNode,
    ): Promise<void> {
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
      entries: readonly DomainTypes.CatalogEntry[],
    ): Promise<void> {
      const target = findEditShellNode();

      if (!target) {
        return;
      }

      try {
        const { node } = await updateCatalogEntry(
          target.id,
          firstCatalogEntry(entries),
        );

        replaceServerNode(node);
        setActionError("");
      } catch (error) {
        reportActionError(error, "Could not save the placeholder.");
        throw error;
      }
    };

  return {
    handleClearCover,
    handleDuplicateNode,
    handleEditShell,
    handleRemove,
    handleSetCover,
  };
};

export default createShowcaseItemActions;
