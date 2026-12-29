/* oxlint-disable eslint/max-lines-per-function, unicorn-js/consistent-arrow-return-style -- The showcase-tree-walk module keeps the ported React structure and co-located handlers. */
// Pure helpers over a Showcase's nested node tree. The tree arrives from
// `GET /api/showcases/:id/tree` already nested and ordered, so these functions
// Only walk, replace, remove, append, and derive state — they never read the
// Network and hold no state. Keeping them here (beside `showcaseCovers.js`)
// Lets the screen stay about rendering and lets the walkers be tested on plain
// Objects. Catalog state (owned/seen/unseen, counts, filters, the primary, and
// The merge key) is derived from the flags the server supplies.

import type DomainTypes from "../types/domain";

// Walk the tree by the drilled node ids. A stale id (e.g. a node removed in
// Another tab) stops the walk at the last resolvable level.
const findNodePathSolid = function findNodePathSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    idsSolid: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    const pathSolid: DomainTypes.ShowcaseNode[] = [];
    let levelSolid = nodesSolid;

    for (const idSolid of idsSolid) {
      const nodeSolid = levelSolid.find(
        (entrySolid) => entrySolid.id === idSolid,
      );

      if (!nodeSolid) {
        break;
      }

      pathSolid.push(nodeSolid);
      levelSolid = nodeSolid.children;
    }

    return pathSolid;
  },
  // The id chain from the root to `targetId`, or [] when it is not in this tree.
  // View mode derives its drill state from the `?node=` parameter through this.
  findNodeIdPathSolid = function findNodeIdPathSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    targetIdSolid: number,
  ): readonly number[] {
    for (const nodeSolid of nodesSolid) {
      if (nodeSolid.id === targetIdSolid) {
        return [nodeSolid.id];
      }

      const nestedSolid = findNodeIdPathSolid(
        nodeSolid.children,
        targetIdSolid,
      );

      if (nestedSolid.length > 0) {
        return [nodeSolid.id, ...nestedSolid];
      }
    }

    return [];
  },
  // Every Category Placement or Grouping in preorder, each with the names that
  // Lead to it, so same-named Groupings at different levels stay distinct.
  containerNodesSolid = function containerNodesSolid(
    nodesSolid?: readonly DomainTypes.ShowcaseNode[],
    trailSolid: readonly string[] = [],
  ): readonly { id: number; path: readonly string[] }[] {
    const foundSolid: { id: number; path: readonly string[] }[] = [],
      listSolid = nodesSolid ?? [],
      containersSolid = listSolid.filter(
        (entrySolid) =>
          entrySolid.node_type === "category" ||
          entrySolid.node_type === "grouping",
      );

    for (const nodeSolid of containersSolid) {
      const pathSolid = [...trailSolid, nodeSolid.name ?? "Untitled"];
      foundSolid.push(
        { id: nodeSolid.id, path: pathSolid },
        ...containerNodesSolid(nodeSolid.children, pathSolid),
      );
    }

    return foundSolid;
  },
  findNodeByIdSolid = function findNodeByIdSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    nodeIdSolid: number,
  ): DomainTypes.ShowcaseNode | undefined {
    for (const nodeSolid of nodesSolid) {
      if (nodeSolid.id === nodeIdSolid) {
        return nodeSolid;
      }

      const foundSolid = findNodeByIdSolid(nodeSolid.children, nodeIdSolid);

      if (foundSolid) {
        return foundSolid;
      }
    }

    return undefined;
  },
  isCatalogEntrySolid = function isCatalogEntrySolid(
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ): boolean {
    return nodeSolid?.node_type === "catalog_entry";
  },
  // The parent id of a node, or undefined for a top-level node (and for an id that is
  // Not in this tree). Insert-after and remove focus both need it.
  findParentIdSolid = function findParentIdSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
    nodeIdSolid: number,
  ): number | undefined {
    const listSolid = nodesSolid ?? [];

    for (const nodeSolid of listSolid) {
      if (
        nodeSolid.children.some((childSolid) => childSolid.id === nodeIdSolid)
      ) {
        return nodeSolid.id;
      }

      const nestedSolid = findParentIdSolid(nodeSolid.children, nodeIdSolid);

      if (nestedSolid !== undefined) {
        return nestedSolid;
      }
    }

    return undefined;
  },
  // The card node that displays a Note. Ownership is per Note, so a mark repaints
  // The tree at this node; `undefined` when the Note is not in this Showcase.
  findNodeIdForNoteSolid = function findNodeIdForNoteSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
    noteIdSolid: number,
  ): number | undefined {
    const listSolid = nodesSolid ?? [];

    for (const nodeSolid of listSolid) {
      if (
        nodeSolid.node_type === "note" &&
        nodeSolid.note?.id === noteIdSolid
      ) {
        return nodeSolid.id;
      }

      const nestedSolid = findNodeIdForNoteSolid(
        nodeSolid.children,
        noteIdSolid,
      );

      if (nestedSolid !== undefined) {
        return nestedSolid;
      }
    }

    return undefined;
  },
  // The number of note nodes anywhere in the tree. The presentation header's
  // "N notes" total reads this (falls back to the showcase row before load).
  // Every Note id presented by a Note leaf. Grouping covers do not count: the
  // Tray's "in this showcase" rule is about cards, not decorations.
  collectShowcaseNoteIdsSolid = function collectShowcaseNoteIdsSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly number[] {
    const idsSolid: number[] = [],
      listSolid = nodesSolid ?? [];

    for (const nodeSolid of listSolid) {
      if (nodeSolid.node_type === "note" && nodeSolid.note_id !== undefined) {
        idsSolid.push(nodeSolid.note_id);
      }

      if (nodeSolid.children.length > 0) {
        idsSolid.push(...collectShowcaseNoteIdsSolid(nodeSolid.children));
      }
    }

    return idsSolid;
  },
  countNoteNodesSolid = function countNoteNodesSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
  ): number {
    let totalSolid = 0;

    for (const nodeSolid of nodesSolid) {
      if (nodeSolid.node_type === "note") {
        totalSolid += 1;
      }

      if (nodeSolid.children.length > 0) {
        totalSolid += countNoteNodesSolid(nodeSolid.children);
      }
    }

    return totalSolid;
  },
  // View mode keeps a Grouping when anything presentable sits beneath it: a note
  // Leaf or a Catalog entry. An entry is always a planned position, so hiding the
  // Grouping would hide the checklist's empty slots too.
  isPresentableSolid = function isPresentableSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
  ): boolean {
    return (
      nodeSolid.node_type === "note" ||
      isCatalogEntrySolid(nodeSolid) ||
      nodeSolid.children.some(isPresentableSolid)
    );
  },
  // View mode hides empty Groupings (nothing presentable beneath them) so the
  // Presentation never shows an empty card; edit mode keeps them so they can be
  // Filled. Notes and Categories pass through untouched — Categories are filtered
  // At the section level, not here.
  visibleChildNodesSolid = function visibleChildNodesSolid(
    childrenSolid: readonly DomainTypes.ShowcaseNode[],
    isEditModeSolid: boolean,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (isEditModeSolid) {
      return childrenSolid;
    }

    return childrenSolid.filter(
      (nodeSolid) =>
        nodeSolid.node_type !== "grouping" || isPresentableSolid(nodeSolid),
    );
  },
  isNoteNodeSolid = function isNoteNodeSolid(
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ): boolean {
    return nodeSolid?.node_type === "note";
  },
  showcaseTreeWalkModuleSolid = {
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
  };

export default showcaseTreeWalkModuleSolid;
