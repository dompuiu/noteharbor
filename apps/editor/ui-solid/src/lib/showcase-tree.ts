// Public surface of the Showcase tree helpers. Each group lives in its own
// Sibling module and is re-assembled here so importers keep one default module.

import showcaseTreeCatalogLabelsModule from "./showcase-tree-catalog-labels";
import showcaseTreeCatalogStateModule from "./showcase-tree-catalog-state";
import showcaseTreeMutateModule from "./showcase-tree-mutate";
import showcaseTreeOwnershipModule from "./showcase-tree-ownership";
import showcaseTreeWalkModule from "./showcase-tree-walk";

const {
    catalogEntryCaption: catalogEntryCaptionSolid,
    catalogEntryIdentity: catalogEntryIdentitySolid,
    catalogEntryLabel: catalogEntryLabelSolid,
    isSameCatalogEntry: isSameCatalogEntrySolid,
    normalizeCatalogEntry: normalizeCatalogEntrySolid,
    showcaseNodeLabel: showcaseNodeLabelSolid,
    showcaseNodeTypeLabel: showcaseNodeTypeLabelSolid,
  } = showcaseTreeCatalogLabelsModule,
  {
    catalogCounts: catalogCountsSolid,
    catalogEntryState: catalogEntryStateSolid,
    catalogPresentationNotes: catalogPresentationNotesSolid,
    filterCatalogTree: filterCatalogTreeSolid,
    nodeCatalogState: nodeCatalogStateSolid,
    showcaseNoteState: showcaseNoteStateSolid,
  } = showcaseTreeCatalogStateModule,
  {
    appendChildren: appendChildrenSolid,
    appendPositionFor: appendPositionForSolid,
    applyChildOrder: applyChildOrderSolid,
    moveNodeTree: moveNodeTreeSolid,
    removeNodeTree: removeNodeTreeSolid,
    reorderNodeTree: reorderNodeTreeSolid,
    setNoteOwned: setNoteOwnedSolid,
    updateNodeTree: updateNodeTreeSolid,
  } = showcaseTreeMutateModule,
  {
    noteOwnedInTree: noteOwnedInTreeSolid,
    showcaseCountLabel: showcaseCountLabelSolid,
  } = showcaseTreeOwnershipModule,
  {
    collectShowcaseNoteIds: collectShowcaseNoteIdsSolid,
    containerNodes: containerNodesSolid,
    countNoteNodes: countNoteNodesSolid,
    findNodeById: findNodeByIdSolid,
    findNodeIdForNote: findNodeIdForNoteSolid,
    findNodeIdPath: findNodeIdPathSolid,
    findNodePath: findNodePathSolid,
    findParentId: findParentIdSolid,
    isCatalogEntry: isCatalogEntrySolid,
    isNoteNode: isNoteNodeSolid,
    visibleChildNodes: visibleChildNodesSolid,
  } = showcaseTreeWalkModule,
  showcaseTreeModuleSolid = {
    appendChildren: appendChildrenSolid,
    appendPositionFor: appendPositionForSolid,
    applyChildOrder: applyChildOrderSolid,
    catalogCounts: catalogCountsSolid,
    catalogEntryCaption: catalogEntryCaptionSolid,
    catalogEntryIdentity: catalogEntryIdentitySolid,
    catalogEntryLabel: catalogEntryLabelSolid,
    catalogEntryState: catalogEntryStateSolid,
    catalogPresentationNotes: catalogPresentationNotesSolid,
    collectShowcaseNoteIds: collectShowcaseNoteIdsSolid,
    containerNodes: containerNodesSolid,
    countNoteNodes: countNoteNodesSolid,
    filterCatalogTree: filterCatalogTreeSolid,
    findNodeById: findNodeByIdSolid,
    findNodeIdForNote: findNodeIdForNoteSolid,
    findNodeIdPath: findNodeIdPathSolid,
    findNodePath: findNodePathSolid,
    findParentId: findParentIdSolid,
    isCatalogEntry: isCatalogEntrySolid,
    isNoteNode: isNoteNodeSolid,
    moveNodeTree: moveNodeTreeSolid,
    nodeCatalogState: nodeCatalogStateSolid,
    normalizeCatalogEntry: normalizeCatalogEntrySolid,
    noteOwnedInTree: noteOwnedInTreeSolid,
    removeNodeTree: removeNodeTreeSolid,
    reorderNodeTree: reorderNodeTreeSolid,
    sameCatalogEntry: isSameCatalogEntrySolid,
    setNoteOwned: setNoteOwnedSolid,
    showcaseCountLabel: showcaseCountLabelSolid,
    showcaseNodeLabel: showcaseNodeLabelSolid,
    showcaseNodeTypeLabel: showcaseNodeTypeLabelSolid,
    showcaseNoteState: showcaseNoteStateSolid,
    updateNodeTree: updateNodeTreeSolid,
    visibleChildNodes: visibleChildNodesSolid,
  };

// ── Catalog state ─────────────────────────────────────────────────────────

// Header and filter counts over every card in the tree: Catalog entries and
// Note leaves. `complete` means nothing is missing (no seen and no unseen).
// The sidebar row is entry-based instead (see `showcaseCountLabel`).
// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export interface CatalogCounts {
  readonly owned: number;
  readonly seen: number;
  readonly unseen: number;
  readonly total: number;
  readonly complete: boolean;
}

export default showcaseTreeModuleSolid;
