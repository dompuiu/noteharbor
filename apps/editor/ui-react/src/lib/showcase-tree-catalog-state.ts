import type DomainTypes from "../types/domain";
import showcaseTreeWalkModule from "./showcase-tree-walk";

// Header and filter counts over every card in the tree: Catalog entries and
// Note leaves. `complete` means nothing is missing (no seen and no unseen).
// The sidebar row is entry-based instead (see `showcaseCountLabel`).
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
  showcaseTreeCatalogStateModule = {
    catalogCounts,
    catalogEntryState,
    catalogPresentationNotes,
    filterCatalogTree,
    nodeCatalogState,
    showcaseNoteState,
  };

export default showcaseTreeCatalogStateModule;
