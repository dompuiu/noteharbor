import type DomainTypes from "../types/domain";
import showcaseTreeWalkModule from "./showcase-tree-walk";

// Header and filter counts over every card in the tree: Catalog entries and
// Note leaves. `complete` means nothing is missing (no seen and no unseen).
// The sidebar row is entry-based instead (see `showcaseCountLabel`).
interface CatalogPresentationNote {
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
}

interface CatalogCounts {
  readonly complete: boolean;
  readonly owned: number;
  readonly seen: number;
  readonly total: number;
  readonly unseen: number;
}

const { isCatalogEntry } = showcaseTreeWalkModule,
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
  ): readonly CatalogPresentationNote[] {
    const out: CatalogPresentationNote[] = [],
      nodesToVisit = nodes ?? [];

    for (const node of nodesToVisit) {
      const state = nodeCatalogState(node);

      if (!state) {
        out.push(...catalogPresentationNotes(node.children));
      } else if (state === "owned" && node.note) {
        out.push({ nodeId: node.id, note: node.note });
      }
    }
    return out;
  },
  countCatalogNode = function countCatalogNode(
    node: DomainTypes.ShowcaseNode,
    counts: CatalogCounts,
  ): CatalogCounts {
    const state = nodeCatalogState(node);

    if (!state) {
      return counts;
    }
    return {
      ...counts,
      [state]: counts[state] + 1,
      total: counts.total + 1,
    };
  },
  catalogCounts = function catalogCounts(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): CatalogCounts {
    const stack = [...(nodes ?? [])];
    let counts = { complete: false, owned: 0, seen: 0, total: 0, unseen: 0 };

    while (stack.length > 0) {
      const node = stack.pop();

      if (!node) {
        break;
      }
      counts = countCatalogNode(node, counts);
      stack.push(...node.children);
    }
    counts.complete =
      counts.total > 0 && counts.seen === 0 && counts.unseen === 0;
    return counts;
  },
  // Apply one of the catalog filters without losing the containers that hold a
  // Match. Entries and note leaves match by state; a Grouping survives only when
  // A match sits beneath it, and an empty Category drops out so no section
  // Renders bare. `all` hands the tree back untouched.
  filterCatalogByState = function filterCatalogByState(
    node: DomainTypes.ShowcaseNode,
    filter: string,
    state: DomainTypes.OwnershipState,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (state === filter) {
      return [node];
    }
    return [];
  },
  filterCatalogNode = function filterCatalogNode(
    node: DomainTypes.ShowcaseNode,
    filter: string,
  ): readonly DomainTypes.ShowcaseNode[] {
    const state = nodeCatalogState(node);

    if (state) {
      return filterCatalogByState(node, filter, state);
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
  showcaseTreeCatalogStateModule = {
    catalogCounts,
    catalogEntryState,
    catalogPresentationNotes,
    filterCatalogTree,
    nodeCatalogState,
    showcaseNoteState,
  };

export default showcaseTreeCatalogStateModule;
