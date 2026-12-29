// The shared Grouping cover resolver. A Grouping card shows the manual cover
// Note when one is set; otherwise the first Note beneath it, depth-first in
// Manual (position) order. With nothing resolvable it returns undefined, and the
// Card falls back to a neutral gradient placeholder (presentation spec §4).
//
// The tree already carries the referenced Note (`cover_note`, `note`) so the
// Resolver is a pure function over one node and stays independent of the
// Notes table / slideshow image logic.

import type DomainTypes from "../types/domain";

const firstNoteBeneathSolid = function firstNoteBeneathSolid(
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ): DomainTypes.Note | undefined {
    const childrenSolid = nodeSolid?.children ?? [];

    for (const childSolid of childrenSolid) {
      if (childSolid.node_type === "note" && childSolid.note) {
        return childSolid.note;
      }

      const nestedSolid = firstNoteBeneathSolid(childSolid);

      if (nestedSolid) {
        return nestedSolid;
      }
    }

    return undefined;
  },
  resolveGroupingCoverSolid = function resolveGroupingCoverSolid(
    nodeSolid: DomainTypes.ShowcaseNode | undefined,
  ): DomainTypes.Note | undefined {
    if (nodeSolid?.cover_note) {
      return nodeSolid.cover_note;
    }

    return firstNoteBeneathSolid(nodeSolid);
  };

export default resolveGroupingCoverSolid;
