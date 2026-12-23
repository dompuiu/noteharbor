// Pure helpers over a Showcase's nested node tree. The tree arrives from
// `GET /api/showcases/:id/tree` already nested and ordered, so these functions
// Only walk, replace, remove, append, and derive state — they never read the
// Network and hold no state. Keeping them here (beside `showcaseCovers.js`)
// Lets the screen stay about rendering and lets the walkers be tested on plain
// Objects. Catalog state (owned/seen/unseen, counts, filters, the primary, and
// The merge key) is derived from the flags the server supplies.

import type DomainTypes from "../types/domain";
import showcaseNoteLabelsModule from "./showcase-note-labels";
import textValue from "./text";

// Walk the tree by the drilled node ids. A stale id (e.g. a node removed in
// Another tab) stops the walk at the last resolvable level.
const {
    formatShowcaseCatalogNumber,
    showcaseNoteDisplayParts,
    showcaseNoteTitleParts,
  } = showcaseNoteLabelsModule,
  text = (value: unknown): string => textValue(value).trim(),
  findNodePath = function findNodePath(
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
  // The entry's shortest identity, for the empty well and a manager's heading:
  // The catalog value, else the denomination, else "Unidentified".
  catalogEntryIdentity = function catalogEntryIdentity(
    entry: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): string {
    return (
      formatShowcaseCatalogNumber({ value: entry?.catalog_number }) ||
      (entry?.denomination ?? "").trim() ||
      "Unidentified"
    );
  },
  // One label for a card of any kind, shared by drag announcements, the spring
  // Drawer, and the move dialog. Catalog entries and notes have no `name`.
  showcaseNodeLabel = function showcaseNodeLabel(
    node?: DomainTypes.ShowcaseNode,
  ): string {
    if (!node) {
      return "item";
    }

    if (node.node_type === "note") {
      return showcaseNoteDisplayParts(node.note ?? {}).join(" ") || "note";
    }

    if (isCatalogEntry(node)) {
      return catalogEntryIdentity(node.entry);
    }

    return node.name ?? "item";
  },
  showcaseNodeTypeLabel = function showcaseNodeTypeLabel(
    node?: DomainTypes.ShowcaseNode,
  ): string {
    if (!node) {
      return "Item";
    }

    if (node.node_type === "note") {
      return "Note";
    }

    if (isCatalogEntry(node)) {
      return "Placeholder";
    }

    if (node.node_type === "grouping") {
      return "Grouping";
    }
    return "Category";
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
  // Replace one node anywhere in the tree, keeping the same references when the
  // Id is not present so React does not re-render untouched branches.
  updateNodeTree = function updateNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number,
    update: (node: DomainTypes.ShowcaseNode) => DomainTypes.ShowcaseNode,
  ): readonly DomainTypes.ShowcaseNode[] {
    const next = nodes.map((node) => {
      if (node.id === nodeId) {
        return update(node);
      }

      if (node.children.length > 0) {
        const children = updateNodeTree(node.children, nodeId, update);

        if (children !== node.children) {
          return { ...node, children };
        }
      }

      return node;
    });

    if (next.some((node, index) => node !== nodes[index])) {
      return next;
    }
    return nodes;
  },
  removeNodeTree = function removeNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    nodeId: number,
  ): readonly DomainTypes.ShowcaseNode[] {
    const next = nodes
      .filter((node) => node.id !== nodeId)
      .map((node) => {
        if (node.children.length === 0) {
          return node;
        }

        const children = removeNodeTree(node.children, nodeId);

        if (children === node.children) {
          return node;
        }

        return { ...node, children };
      });

    if (
      next.length === nodes.length &&
      next.every((node, index) => node === nodes[index])
    ) {
      return nodes;
    }
    return next;
  },
  // Apply a batch of just-added children under their parent, anywhere in the tree,
  // From the server's rows — no full refetch.
  appendChildren = function appendChildren(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number,
    added: readonly DomainTypes.ShowcaseNode[],
  ): readonly DomainTypes.ShowcaseNode[] {
    return nodes.map((node) => {
      if (node.id === parentId) {
        return { ...node, children: [...node.children, ...added] };
      }

      if (node.children.length > 0) {
        return {
          ...node,
          children: appendChildren(node.children, parentId, added),
        };
      }

      return node;
    });
  },
  // Put a parent's children into the given id order, keeping any node the caller
  // Omitted at the end (defensive: the server rejects a partial list anyway).
  applyChildOrder = function applyChildOrder(
    children: readonly DomainTypes.ShowcaseNode[],
    orderedIds: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    const byId = new Map(children.map((node) => [node.id, node]));

    for (const nodeId of orderedIds) {
      byId.delete(nodeId);
    }

    {
      const ordered = orderedIds
        .map((nodeId) => children.find((node) => node.id === nodeId))
        .filter((node): node is DomainTypes.ShowcaseNode => Boolean(node));

      return [...ordered, ...byId.values()];
    }
  },
  // Apply a reorder to the local tree without refetching: the top level when the
  // Parent is undefined, otherwise the matching parent's children.
  reorderNodeTree = function reorderNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
    orderedIds: readonly number[],
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentId === undefined) {
      return applyChildOrder(nodes, orderedIds);
    }

    return updateNodeTree(nodes, parentId, (parent) => {
      const returnValue = {
        ...parent,
        children: applyChildOrder(parent.children, orderedIds),
      };
      return returnValue;
    });
  },
  // Insert one already-removed node under a parent at `index` (the final
  // Zero-based position). The top level is `parentId === undefined`.
  insertNodeTree = function insertNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    {
      index,
      node,
      parentId,
    }: {
      readonly index: number;
      readonly node: DomainTypes.ShowcaseNode;
      readonly parentId: number | undefined;
    },
  ): readonly DomainTypes.ShowcaseNode[] {
    if (parentId === undefined) {
      const next = [...nodes];
      next.splice(Math.max(0, Math.min(index, next.length)), 0, node);
      return next;
    }

    return updateNodeTree(nodes, parentId, (parent) => {
      const children = [...parent.children];
      children.splice(Math.max(0, Math.min(index, children.length)), 0, node);
      return { ...parent, children };
    });
  },
  // Reparent one node without refetching: remove it from wherever it sits, then
  // Insert it under `parentId` at the final index. A target inside the moved
  // Subtree is refused on the server, so the helper returns the tree untouched
  // Rather than silently duplicating the node.
  moveNodeTree = function moveNodeTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    {
      index,
      nodeId,
      parentId,
    }: {
      readonly index: number;
      readonly nodeId: number;
      readonly parentId: number | undefined;
    },
  ): readonly DomainTypes.ShowcaseNode[] {
    const node = findNodeById(nodes, nodeId);

    if (!node) {
      return nodes;
    }

    if (parentId !== undefined) {
      const targetPath = findNodeIdPath(nodes, parentId);

      if (targetPath.includes(nodeId)) {
        return nodes;
      }
    }

    return insertNodeTree(removeNodeTree(nodes, nodeId), {
      index,
      node,
      parentId,
    });
  },
  // The final index for appending a node to a sibling list that may still hold
  // It. The server's `position` counts the list after the source is removed, so
  // Both drag drops and the move dialog share this one calculation.
  appendPositionFor = function appendPositionFor(
    children: readonly DomainTypes.ShowcaseNode[] | undefined,
    nodeId: number,
  ): number {
    return (children ?? []).filter((child) => child.id !== nodeId).length;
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
  // A Placeholder is one planned position: it holds no note, so it is always
  // Unseen until the collector replaces it with a real note card.
  catalogEntryState = function catalogEntryState(): DomainTypes.OwnershipState {
    return "unseen";
  },
  // A note leaf has no unseen state: it is the library record, so its own flag
  // Is the whole answer.
  showcaseNoteState = function showcaseNoteState(
    node: DomainTypes.ShowcaseNode | undefined,
  ): DomainTypes.OwnershipState {
    if (node?.note?.owned === true) {
      return "owned";
    }
    return "seen";
  },
  // The card state for a node, or undefined for containers (categories, groupings).
  nodeCatalogState = function nodeCatalogState(
    node: DomainTypes.ShowcaseNode | undefined,
  ): DomainTypes.OwnershipState | undefined {
    if (isCatalogEntry(node)) {
      return catalogEntryState();
    }

    if (node?.node_type === "note") {
      return showcaseNoteState(node);
    }

    return undefined;
  },
  // Presentation order for a catalog: one slide per owned note leaf, in tree
  // Order. Seen and unseen cards are skipped, and a planned position never
  // Presents because it holds no note.
  catalogPresentationNotes = function catalogPresentationNotes(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly { nodeId: number; note: DomainTypes.Note }[] {
    const out: { nodeId: number; note: DomainTypes.Note }[] = [],
      walk = function walk(
        list: readonly DomainTypes.ShowcaseNode[] | undefined,
      ): void {
        const nodesToVisit = list ?? [];

        for (const node of nodesToVisit) {
          const state = nodeCatalogState(node);

          if (state) {
            if (state === "owned" && node.note) {
              out.push({ nodeId: node.id, note: node.note });
            }
          } else {
            walk(node.children);
          }
        }
      };

    walk(nodes);
    return out;
  },
  catalogCounts = function catalogCounts(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): CatalogCounts {
    const counts = { complete: false, owned: 0, seen: 0, total: 0, unseen: 0 },
      visit = function visit(
        list: readonly DomainTypes.ShowcaseNode[] | undefined,
      ): void {
        const nodesToVisit = list ?? [];

        for (const node of nodesToVisit) {
          const state = nodeCatalogState(node);

          if (state) {
            counts[state] += 1;
            counts.total += 1;
          }

          visit(node.children);
        }
      };

    visit(nodes);
    counts.complete =
      counts.total > 0 && counts.seen === 0 && counts.unseen === 0;

    return counts;
  },
  // Apply one of the catalog filters without losing the containers that hold a
  // Match. Entries and note leaves match by state; a Grouping survives only when
  // A match sits beneath it, and an empty Category drops out so no section
  // Renders bare. `all` hands the tree back untouched.
  filterCatalogNode = function filterCatalogNode(
    node: DomainTypes.ShowcaseNode,
    filter: string,
  ): readonly DomainTypes.ShowcaseNode[] {
    const state = nodeCatalogState(node);

    if (state) {
      if (state === filter) {
        return [node];
      }
      return [];
    }

    {
      const children = node.children.flatMap((child) =>
        filterCatalogNode(child, filter),
      );
      if (children.length > 0) {
        return [{ ...node, children }];
      }
      return [];
    }
  },
  filterCatalogNodes = function filterCatalogNodes(
    list: readonly DomainTypes.ShowcaseNode[] | undefined,
    filter: string,
  ): readonly DomainTypes.ShowcaseNode[] {
    const result: DomainTypes.ShowcaseNode[] = [],
      nodesToVisit = list ?? [];

    for (const node of nodesToVisit) {
      result.push(...filterCatalogNode(node, filter));
    }

    return result;
  },
  filterCatalogTree = function filterCatalogTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    filter: string | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (filter === undefined || ["", "all"].includes(filter)) {
      return nodes;
    }

    return filterCatalogNodes(nodes, filter);
  },
  // The entry's one-line caption for cards, previews, and the editor: catalog
  // Value · date · denomination, falling back to the identity when the entry
  // Carries no details.
  // `compact` is the small card's `P17` form of the catalog value.
  catalogEntryCaption = function catalogEntryCaption({
    compact,
    entry,
  }: {
    readonly compact?: boolean;
    readonly entry?: Readonly<Partial<DomainTypes.CatalogEntry>>;
  } = {}): string {
    return (
      showcaseNoteTitleParts(entry, { compact }).join(" · ") ||
      catalogEntryIdentity(entry)
    );
  },
  // The entry's identity for accessible names and managers: its own catalog
  // Metadata, because the position and the record are independent. Falls back to
  // The denomination, then to "Unidentified".
  catalogEntryLabel = function catalogEntryLabel(
    entry: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): string {
    const catalog = formatShowcaseCatalogNumber({
        value: entry?.catalog_number,
      }),
      denomination = (entry?.denomination ?? "").trim(),
      issueDate = (entry?.issue_date ?? "").trim(),
      identity = catalogEntryIdentity(entry);
    let value = "";
    if (catalog) {
      value = denomination;
    }
    {
      const details = [value, issueDate].filter(Boolean);

      return [identity, ...details].join(", ");
    }
  },
  // One entry's catalog metadata as the wire shape carries it: five trimmed
  // Strings. A partial entry feeds it. Notes are the entry's own reminder, never
  // The linked Note's notes field.
  normalizeCatalogEntry = function normalizeCatalogEntry(
    entry: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): DomainTypes.CatalogEntry {
    return {
      catalog_number: text(entry?.catalog_number),
      denomination: text(entry?.denomination),
      issue_date: text(entry?.issue_date),
      notes: text(entry?.notes),
      source: text(entry?.source),
    };
  },
  // Metadata equality ignores surrounding whitespace, the only difference the
  // Form can introduce without meaning a change.
  isSameCatalogEntry = function isSameCatalogEntry(
    left: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
    right: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): boolean {
    const normalizedLeft = normalizeCatalogEntry(left),
      normalizedRight = normalizeCatalogEntry(right);

    return (
      normalizedLeft.catalog_number === normalizedRight.catalog_number &&
      normalizedLeft.denomination === normalizedRight.denomination &&
      normalizedLeft.issue_date === normalizedRight.issue_date &&
      normalizedLeft.notes === normalizedRight.notes &&
      normalizedLeft.source === normalizedRight.source
    );
  },
  // Mark one Note owned or not owned everywhere the tree shows it: its note
  // Leaves. The flag is the library record's, so one change repaints every card
  // In every Showcase that displays the same note.
  // Returns the same tree when the note is absent or already carries the flag.
  setNoteOwned = function setNoteOwned(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
    noteId: number,
    isOwned: boolean,
  ): readonly DomainTypes.ShowcaseNode[] {
    const list = nodes ?? [],
      next = list.map((node) => {
        let updated = node;

        if (
          node.node_type === "note" &&
          node.note?.id === noteId &&
          node.note.owned !== isOwned
        ) {
          updated = { ...node, note: { ...node.note, owned: isOwned } };
        }

        if (node.children.length > 0) {
          const children = setNoteOwned(node.children, noteId, isOwned);

          if (children !== node.children) {
            updated = { ...updated, children };
          }
        }

        return updated;
      });

    if (next.some((node, index) => node !== list[index])) {
      return next;
    }
    return list;
  },
  // The Note's owned flag as the tree currently holds it. An ownership write
  // Reads this, not the render-time Note, so a second write (Undo) reverts from
  // The live value rather than from the value before the first write.
  noteOwnedInTree = function noteOwnedInTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
    noteId: number,
  ): boolean | undefined {
    const nodeId = findNodeIdForNote(nodes, noteId);

    if (nodeId === undefined) {
      return undefined;
    }

    {
      const node = findNodeById(nodes, nodeId);

      if (!node) {
        return undefined;
      }

      return node.note?.owned;
    }
  },
  // The showcase list row's sidebar count. A catalog showcase prints owned over
  // Total entries; a presentation-only showcase keeps its note count. `undefined`
  // Lets the sidebar fall back to initials when the payload has no count yet.
  finiteCount = function finiteCount(value: unknown): number {
    if (Number.isFinite(value)) {
      return Number(value);
    }
    return 0;
  },
  showcaseCountLabel = function showcaseCountLabel(
    showcase?:
      | Readonly<
          Pick<
            DomainTypes.Showcase,
            "catalog_entry_count" | "owned_count" | "entry_count" | "note_count"
          >
        >
      | Readonly<Record<string, unknown>>,
  ): string | undefined {
    if (!showcase) {
      return undefined;
    }

    const catalogEntryCount = Number(showcase.catalog_entry_count ?? 0);
    if (catalogEntryCount > 0) {
      const owned = finiteCount(showcase.owned_count),
        total = finiteCount(showcase.entry_count);
      return `${owned} / ${total}`;
    }

    if (Number.isFinite(showcase.note_count)) {
      return String(showcase.note_count);
    }
    return undefined;
  },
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
