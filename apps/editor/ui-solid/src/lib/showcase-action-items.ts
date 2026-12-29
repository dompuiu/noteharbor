/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/no-adjacent-block-comments -- The showcase-action-items module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { Setter } from "solid-js";
import type DomainTypes from "../types/domain";
import type { Navigator } from "@solidjs/router";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import routesModule from "./routes";
import showcaseActionHelpersModule from "./showcase-action-helpers";
import showcaseScreenModule from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface ShowcaseItemActions {
  readonly handleClearCover: (
    groupingNodeSolid: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleDuplicateNode: (
    targetShowcaseIdSolid: number,
    parentIdSolid?: number,
  ) => Promise<void>;
  readonly handleEditShell: (
    entriesSolid: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleRemove: (
    nodeSolid?: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleSetCover: (
    /* jscpd:ignore-start */
    noteNodeSolid: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
}

interface DuplicateCopyRequest {
  readonly parentId: number | undefined;
  readonly source: DomainTypes.ShowcaseNode;
  readonly targetShowcaseId: number;
}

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
  readonly location: {
    /* jscpd:ignore-end */
    readonly hash: string;
    readonly pathname: string;
    readonly search: string;
  };
  readonly navigate: Navigator;
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly refreshCategoryPool: () => Promise<void>;
  readonly refreshShowcasesQuietly: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: Setter<string>;
  readonly setNodes: Setter<readonly DomainTypes.ShowcaseNode[]>;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly toastHost: UiTypes.ToastHandle | undefined;
  readonly urlDrillIds: readonly number[];
}

const {
    firstCatalogEntry: firstCatalogEntrySolid,
    removedNodeBody: removedNodeBodySolid,
  } = showcaseActionHelpersModule,
  {
    deleteNode: deleteNodeSolid,
    duplicateNode: duplicateNodeSolid,
    updateCatalogEntry: updateCatalogEntrySolid,
    updateNode: updateNodeSolid,
  } = apiModule,
  { findNodeById: findNodeByIdSolid } = showcaseScreenModule,
  {
    findParentId: findParentIdSolid,
    removeNodeTree: removeNodeTreeSolid,
    showcaseNodeLabel: showcaseNodeLabelSolid,
  } = showcaseTreeModule,
  { showcaseNodeSearch: showcaseNodeSearchSolid } = routesModule,
  findDuplicateSourceSolid = function findDuplicateSourceSolid(
    contextSolid: ShowcaseItemActionsContext,
  ): DomainTypes.ShowcaseNode | undefined {
    if (contextSolid.duplicateSourceId === undefined) {
      return undefined;
    }
    return findNodeByIdSolid(
      contextSolid.nodesRef.current,
      contextSolid.duplicateSourceId,
    );
  },
  duplicateNodeCopySolid = async function duplicateNodeCopySolid(
    contextSolid: ShowcaseItemActionsContext,
    requestSolid: DuplicateCopyRequest,
  ): Promise<DomainTypes.ShowcaseNode> {
    const targetSolid = contextSolid.showcases.find(
        (entrySolid) => entrySolid.id === requestSolid.targetShowcaseId,
      ),
      { node: nodeSolid } = await duplicateNodeSolid(
        requestSolid.source.id,
        requestSolid.targetShowcaseId,
        requestSolid.parentId,
      );

    contextSolid.setActionError("");
    contextSolid.toastHost?.show(
      `Duplicated ${nodeSolid.name ?? requestSolid.source.name} to ${targetSolid?.name ?? "showcase"}`,
      "success",
    );
    return nodeSolid;
  },
  findEditShellNodeSolid = function findEditShellNodeSolid(
    contextSolid: ShowcaseItemActionsContext,
  ): DomainTypes.ShowcaseNode | undefined {
    if (contextSolid.editShellId === undefined) {
      return undefined;
    }
    return findNodeByIdSolid(
      contextSolid.nodesRef.current,
      contextSolid.editShellId,
    );
  },
  doesConfirmNodeRemovalSolid = async function doesConfirmNodeRemovalSolid(
    contextSolid: ShowcaseItemActionsContext,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): Promise<boolean> {
    return contextSolid.confirm({
      body: removedNodeBodySolid(nodeSolid),
      cancelLabel: "Keep",
      confirmLabel: "Remove",
      title: `Remove “${showcaseNodeLabelSolid(nodeSolid)}” from this showcase?`,
    });
  },
  applyDeletedNodeSolid = function applyDeletedNodeSolid(
    contextSolid: ShowcaseItemActionsContext,
    nodeSolid: DomainTypes.ShowcaseNode,
    parentIdSolid: number | undefined,
  ): void {
    contextSolid.setNodes((currentSolid) =>
      removeNodeTreeSolid(currentSolid, nodeSolid.id),
    );
    contextSolid.setActionError("");
    void contextSolid.refreshShowcasesQuietly();
    if (contextSolid.urlDrillIds.includes(nodeSolid.id)) {
      contextSolid.navigate(
        `${contextSolid.location.pathname}${showcaseNodeSearchSolid(parentIdSolid)}${contextSolid.location.hash}`,
      );
    }
  },
  deleteRemovedNodeSolid = async function deleteRemovedNodeSolid(
    contextSolid: ShowcaseItemActionsContext,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    const parentIdSolid = findParentIdSolid(
      contextSolid.nodesRef.current,
      nodeSolid.id,
    );

    try {
      await deleteNodeSolid(nodeSolid.id);
      applyDeletedNodeSolid(contextSolid, nodeSolid, parentIdSolid);
    } catch (error) {
      contextSolid.reportActionError(error, "Could not remove the item.");
    }
  },
  handleDuplicateNodeSolid = async function handleDuplicateNodeSolid(
    contextSolid: ShowcaseItemActionsContext,
    targetShowcaseIdSolid: number,
    parentIdSolid?: number,
  ): Promise<void> {
    const sourceSolid = findDuplicateSourceSolid(contextSolid);
    if (!sourceSolid) {
      throw new Error("This item is no longer on the canvas.");
    }
    await duplicateNodeCopySolid(contextSolid, {
      parentId: parentIdSolid,
      source: sourceSolid,
      targetShowcaseId: targetShowcaseIdSolid,
    });
    // Only a Category copy touches the shared pool.
    if (sourceSolid.node_type === "category") {
      await contextSolid.refreshCategoryPool();
    }
    void contextSolid.refreshShowcasesQuietly();
  },
  handleRemoveSolid = async function handleRemoveSolid(
    contextSolid: ShowcaseItemActionsContext,
    nodeSolid?: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    if (
      !nodeSolid ||
      !(await doesConfirmNodeRemovalSolid(contextSolid, nodeSolid))
    ) {
      return;
    }
    await deleteRemovedNodeSolid(contextSolid, nodeSolid);
  },
  handleSetCoverSolid = async function handleSetCoverSolid(
    contextSolid: ShowcaseItemActionsContext,
    noteNodeSolid: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    if (contextSolid.displayNode?.node_type !== "grouping") {
      return;
    }
    const coverNoteIdSolid =
      noteNodeSolid.note_id ?? noteNodeSolid.note?.id ?? undefined;

    try {
      const { node: nodeSolid } = await updateNodeSolid(
        contextSolid.displayNode.id,
        {
          cover_note_id: coverNoteIdSolid,
        },
      );
      contextSolid.replaceServerNode(nodeSolid);
      contextSolid.setActionError("");
    } catch (error) {
      contextSolid.reportActionError(error, "Could not set the cover.");
    }
  },
  handleClearCoverSolid = async function handleClearCoverSolid(
    contextSolid: ShowcaseItemActionsContext,
    groupingNodeSolid: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    try {
      const { node: nodeSolid } = await updateNodeSolid(groupingNodeSolid.id, {
        cover_note_id: undefined,
      });
      contextSolid.replaceServerNode(nodeSolid);
      contextSolid.setActionError("");
    } catch (error) {
      contextSolid.reportActionError(error, "Could not clear the cover.");
    }
  },
  handleEditShellSolid = async function handleEditShellSolid(
    contextSolid: ShowcaseItemActionsContext,
    entriesSolid: readonly DomainTypes.CatalogEntry[],
  ): Promise<void> {
    const targetSolid = findEditShellNodeSolid(contextSolid);
    if (!targetSolid) {
      return;
    }
    try {
      const { node: nodeSolid } = await updateCatalogEntrySolid(
        targetSolid.id,
        firstCatalogEntrySolid(entriesSolid),
      );
      contextSolid.replaceServerNode(nodeSolid);
      contextSolid.setActionError("");
    } catch (error) {
      contextSolid.reportActionError(error, "Could not save the placeholder.");
      throw error;
    }
  },
  createShowcaseItemActionsSolid = function createShowcaseItemActionsSolid(
    contextSolid: ShowcaseItemActionsContext,
  ): ShowcaseItemActions {
    return {
      handleClearCover: async (groupingNodeSolid): Promise<void> =>
        handleClearCoverSolid(contextSolid, groupingNodeSolid),
      handleDuplicateNode: async (
        targetShowcaseIdSolid,
        parentIdSolid,
      ): Promise<void> =>
        handleDuplicateNodeSolid(
          contextSolid,
          targetShowcaseIdSolid,
          parentIdSolid,
        ),
      handleEditShell: async (entriesSolid): Promise<void> =>
        handleEditShellSolid(contextSolid, entriesSolid),
      handleRemove: async (nodeSolid): Promise<void> =>
        handleRemoveSolid(contextSolid, nodeSolid),
      handleSetCover: async (noteNodeSolid): Promise<void> =>
        handleSetCoverSolid(contextSolid, noteNodeSolid),
    };
  };

export default createShowcaseItemActionsSolid;
