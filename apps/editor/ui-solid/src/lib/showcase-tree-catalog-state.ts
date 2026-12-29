/* oxlint-disable eslint/max-lines-per-function -- The showcase-tree-catalog-state module keeps the ported React structure and co-located handlers. */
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

const { isCatalogEntry: isCatalogEntrySolid } = showcaseTreeWalkModule,
  catalogEntryStateSolid =
    function catalogEntryStateSolid(): DomainTypes.OwnershipState {
      return "unseen";
    },
  // A note leaf has no unseen state: it is the library record, so its own flag
  // Is the whole answer.
  showcaseNoteStateSolid = function showcaseNoteStateSolid(
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ): DomainTypes.OwnershipState {
    if (nodeSolid?.note?.owned === true) {
      return "owned";
    }
    return "seen";
  },
  // The card state for a node, or undefined for containers (categories, groupings).
  nodeCatalogStateSolid = function nodeCatalogStateSolid(
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ): DomainTypes.OwnershipState | undefined {
    if (isCatalogEntrySolid(nodeSolid)) {
      return catalogEntryStateSolid();
    }

    if (nodeSolid?.node_type === "note") {
      return showcaseNoteStateSolid(nodeSolid);
    }

    return undefined;
  },
  // Presentation order for a catalog: one slide per owned note leaf, in tree
  // Order. Seen and unseen cards are skipped, and a planned position never
  // Presents because it holds no note.
  catalogPresentationNotesSolid = function catalogPresentationNotesSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly CatalogPresentationNote[] {
    const outSolid: CatalogPresentationNote[] = [],
      nodesToVisitSolid = nodesSolid ?? [];

    for (const nodeSolid of nodesToVisitSolid) {
      const stateSolid = nodeCatalogStateSolid(nodeSolid);

      if (!stateSolid) {
        outSolid.push(...catalogPresentationNotesSolid(nodeSolid.children));
      } else if (stateSolid === "owned" && nodeSolid.note) {
        outSolid.push({ nodeId: nodeSolid.id, note: nodeSolid.note });
      }
    }
    return outSolid;
  },
  countCatalogNodeSolid = function countCatalogNodeSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
    countsSolid: CatalogCounts,
  ): CatalogCounts {
    const stateSolid = nodeCatalogStateSolid(nodeSolid);

    if (!stateSolid) {
      return countsSolid;
    }
    return {
      ...countsSolid,
      [stateSolid]: countsSolid[stateSolid] + 1,
      total: countsSolid.total + 1,
    };
  },
  catalogCountsSolid = function catalogCountsSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): CatalogCounts {
    const stackSolid = [...(nodesSolid ?? [])];
    let countsSolid = {
      complete: false,
      owned: 0,
      seen: 0,
      total: 0,
      unseen: 0,
    };

    while (stackSolid.length > 0) {
      const nodeSolid = stackSolid.pop();

      if (!nodeSolid) {
        break;
      }
      countsSolid = countCatalogNodeSolid(nodeSolid, countsSolid);
      stackSolid.push(...nodeSolid.children);
    }
    countsSolid.complete =
      countsSolid.total > 0 &&
      countsSolid.seen === 0 &&
      countsSolid.unseen === 0;
    return countsSolid;
  },
  // Apply one of the catalog filters without losing the containers that hold a
  // Match. Entries and note leaves match by state; a Grouping survives only when
  // A match sits beneath it, and an empty Category drops out so no section
  // Renders bare. `all` hands the tree back untouched.
  filterCatalogByStateSolid = function filterCatalogByStateSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
    filterSolid: string,
    stateSolid: DomainTypes.OwnershipState,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (stateSolid === filterSolid) {
      return [nodeSolid];
    }
    return [];
  },
  filterCatalogNodeSolid = function filterCatalogNodeSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
    filterSolid: string,
  ): readonly DomainTypes.ShowcaseNode[] {
    const stateSolid = nodeCatalogStateSolid(nodeSolid);

    if (stateSolid) {
      return filterCatalogByStateSolid(nodeSolid, filterSolid, stateSolid);
    }
    {
      const childrenSolid = nodeSolid.children.flatMap((childSolid) =>
        filterCatalogNodeSolid(childSolid, filterSolid),
      );
      if (childrenSolid.length > 0) {
        return [{ ...nodeSolid, children: childrenSolid }];
      }
      return [];
    }
  },
  filterCatalogNodesSolid = function filterCatalogNodesSolid(
    listSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
    filterSolid: string,
  ): readonly DomainTypes.ShowcaseNode[] {
    const resultSolid: DomainTypes.ShowcaseNode[] = [],
      nodesToVisitSolid = listSolid ?? [];

    for (const nodeSolid of nodesToVisitSolid) {
      resultSolid.push(...filterCatalogNodeSolid(nodeSolid, filterSolid));
    }

    return resultSolid;
  },
  filterCatalogTreeSolid = function filterCatalogTreeSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    filterSolid: string | undefined,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (filterSolid === undefined || ["", "all"].includes(filterSolid)) {
      return nodesSolid;
    }

    return filterCatalogNodesSolid(nodesSolid, filterSolid);
  },
  showcaseTreeCatalogStateModuleSolid = {
    catalogCounts: catalogCountsSolid,
    catalogEntryState: catalogEntryStateSolid,
    catalogPresentationNotes: catalogPresentationNotesSolid,
    filterCatalogTree: filterCatalogTreeSolid,
    nodeCatalogState: nodeCatalogStateSolid,
    showcaseNoteState: showcaseNoteStateSolid,
  };

export default showcaseTreeCatalogStateModuleSolid;
