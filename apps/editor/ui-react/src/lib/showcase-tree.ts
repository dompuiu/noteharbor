// Public surface of the Showcase tree helpers. Each group lives in its own
// Sibling module and is re-assembled here so importers keep one default module.

import showcaseTreeCatalogLabelsModule from "./showcase-tree-catalog-labels";
import showcaseTreeCatalogStateModule from "./showcase-tree-catalog-state";
import showcaseTreeMutateModule from "./showcase-tree-mutate";
import showcaseTreeOwnershipModule from "./showcase-tree-ownership";
import showcaseTreeWalkModule from "./showcase-tree-walk";

const {
    catalogEntryCaption,
    catalogEntryIdentity,
    catalogEntryLabel,
    isSameCatalogEntry,
    normalizeCatalogEntry,
    showcaseNodeLabel,
    showcaseNodeTypeLabel,
  } = showcaseTreeCatalogLabelsModule,
  {
    catalogCounts,
    catalogEntryState,
    catalogPresentationNotes,
    filterCatalogTree,
    nodeCatalogState,
    showcaseNoteState,
  } = showcaseTreeCatalogStateModule,
  {
    appendChildren,
    appendPositionFor,
    applyChildOrder,
    moveNodeTree,
    removeNodeTree,
    reorderNodeTree,
    setNoteOwned,
    updateNodeTree,
  } = showcaseTreeMutateModule,
  { noteOwnedInTree, showcaseCountLabel } = showcaseTreeOwnershipModule,
  {
    collectShowcaseNoteIds,
    containerNodes,
    countNoteNodes,
    findNodeById,
    findNodeIdForNote,
    findNodeIdPath,
    findNodePath,
    findParentId,
    isCatalogEntry,
    isNoteNode,
    visibleChildNodes,
  } = showcaseTreeWalkModule,
  showcaseTreeModule = {
    appendChildren,
    appendPositionFor,
    applyChildOrder,
    catalogCounts,
    catalogEntryCaption,
    catalogEntryIdentity,
    catalogEntryLabel,
    catalogEntryState,
    catalogPresentationNotes,
    collectShowcaseNoteIds,
    containerNodes,
    countNoteNodes,
    filterCatalogTree,
    findNodeById,
    findNodeIdForNote,
    findNodeIdPath,
    findNodePath,
    findParentId,
    isCatalogEntry,
    isNoteNode,
    moveNodeTree,
    nodeCatalogState,
    normalizeCatalogEntry,
    noteOwnedInTree,
    removeNodeTree,
    reorderNodeTree,
    sameCatalogEntry: isSameCatalogEntry,
    setNoteOwned,
    showcaseCountLabel,
    showcaseNodeLabel,
    showcaseNodeTypeLabel,
    showcaseNoteState,
    updateNodeTree,
    visibleChildNodes,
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

export default showcaseTreeModule;
