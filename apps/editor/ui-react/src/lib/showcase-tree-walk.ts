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
const findNodePath = function findNodePath(
    nodes: readonly DomainTypes.ShowcaseNode[],
    ids: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    const path: DomainTypes.ShowcaseNode[] = [];
    let level = nodes;

    for (const id of ids) {
      const node = level.find((entry) => entry.id === id);

      if (!node) {
        break;
      }

      path.push(node);
      level = node.children;
    }

    return path;
  },
  // The id chain from the root to `targetId`, or [] when it is not in this tree.
  // View mode derives its drill state from the `?node=` parameter through this.
  findNodeIdPath = function findNodeIdPath(
    nodes: readonly DomainTypes.ShowcaseNode[],
    targetId: number,
  ): readonly number[] {
    for (const node of nodes) {
      if (node.id === targetId) {
        return [node.id];
      }

      const nested = findNodeIdPath(node.children, targetId);

      if (nested.length > 0) {
        return [node.id, ...nested];
      }
    }

    return [];
  },
  // Every Category Placement or Grouping in preorder, each with the names that
  // Lead to it, so same-named Groupings at different levels stay distinct.
  containerNodes = function containerNodes(
    nodes?: readonly DomainTypes.ShowcaseNode[],
    trail: readonly string[] = [],
  ): readonly { id: number; path: readonly string[] }[] {
    const found: { id: number; path: readonly string[] }[] = [],
      list = nodes ?? [],
      containers = list.filter(
        (entry) =>
          entry.node_type === "category" || entry.node_type === "grouping",
      );

    for (const node of containers) {
      const path = [...trail, node.name ?? "Untitled"];
      found.push({ id: node.id, path }, ...containerNodes(node.children, path));
    }

    return found;
  },
  findNodeById = function findNodeById(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number,
  ): DomainTypes.ShowcaseNode | undefined {
    for (const node of nodes) {
      if (node.id === nodeId) {
        return node;
      }

      const found = findNodeById(node.children, nodeId);

      if (found) {
        return found;
      }
    }

    return undefined;
  },
  isCatalogEntry = function isCatalogEntry(
    node: DomainTypes.ShowcaseNode | undefined,
  ): boolean {
    return node?.node_type === "catalog_entry";
  },
  // The parent id of a node, or undefined for a top-level node (and for an id that is
  // Not in this tree). Insert-after and remove focus both need it.
  findParentId = function findParentId(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
    nodeId: number,
  ): number | undefined {
    const list = nodes ?? [];

    for (const node of list) {
      if (node.children.some((child) => child.id === nodeId)) {
        return node.id;
      }

      const nested = findParentId(node.children, nodeId);

      if (nested !== undefined) {
        return nested;
      }
    }

    return undefined;
  },
  // The card node that displays a Note. Ownership is per Note, so a mark repaints
  // The tree at this node; `undefined` when the Note is not in this Showcase.
  findNodeIdForNote = function findNodeIdForNote(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
    noteId: number,
  ): number | undefined {
    const list = nodes ?? [];

    for (const node of list) {
      if (node.node_type === "note" && node.note?.id === noteId) {
        return node.id;
      }

      const nested = findNodeIdForNote(node.children, noteId);

      if (nested !== undefined) {
        return nested;
      }
    }

    return undefined;
  },
  // The number of note nodes anywhere in the tree. The presentation header's
  // "N notes" total reads this (falls back to the showcase row before load).
  // Every Note id presented by a Note leaf. Grouping covers do not count: the
  // Tray's "in this showcase" rule is about cards, not decorations.
  collectShowcaseNoteIds = function collectShowcaseNoteIds(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly number[] {
    const ids: number[] = [],
      list = nodes ?? [];

    for (const node of list) {
      if (node.node_type === "note" && node.note_id !== undefined) {
        ids.push(node.note_id);
      }

      if (node.children.length > 0) {
        ids.push(...collectShowcaseNoteIds(node.children));
      }
    }

    return ids;
  },
  countNoteNodes = function countNoteNodes(
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): number {
    let total = 0;

    for (const node of nodes) {
      if (node.node_type === "note") {
        total += 1;
      }

      if (node.children.length > 0) {
        total += countNoteNodes(node.children);
      }
    }

    return total;
  },
  // View mode keeps a Grouping when anything presentable sits beneath it: a note
  // Leaf or a Catalog entry. An entry is always a planned position, so hiding the
  // Grouping would hide the checklist's empty slots too.
  isPresentable = function isPresentable(
    node: DomainTypes.ShowcaseNode,
  ): boolean {
    return (
      node.node_type === "note" ||
      isCatalogEntry(node) ||
      node.children.some(isPresentable)
    );
  },
  // View mode hides empty Groupings (nothing presentable beneath them) so the
  // Presentation never shows an empty card; edit mode keeps them so they can be
  // Filled. Notes and Categories pass through untouched — Categories are filtered
  // At the section level, not here.
  visibleChildNodes = function visibleChildNodes(
    children: readonly DomainTypes.ShowcaseNode[],
    isEditMode: boolean,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (isEditMode) {
      return children;
    }

    return children.filter(
      (node) => node.node_type !== "grouping" || isPresentable(node),
    );
  },
  isNoteNode = function isNoteNode(
    node: DomainTypes.ShowcaseNode | undefined,
  ): boolean {
    return node?.node_type === "note";
  },
  showcaseTreeWalkModule = {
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
  };

export default showcaseTreeWalkModule;
