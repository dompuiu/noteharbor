// The shared Grouping cover resolver. A Grouping card shows the manual cover
// Note when one is set; otherwise the first Note beneath it, depth-first in
// Manual (position) order. With nothing resolvable it returns undefined, and the
// Card falls back to a neutral gradient placeholder (presentation spec §4).
//
// The tree already carries the referenced Note (`cover_note`, `note`) so the
// Resolver is a pure function over one node and stays independent of the
// Notes table / slideshow image logic.

import type DomainTypes from "../types/domain";

const firstNoteBeneath = function firstNoteBeneath(
    node: DomainTypes.ShowcaseNode | undefined,
  ): DomainTypes.Note | undefined {
    const children = node?.children ?? [];

    for (const child of children) {
      if (child.node_type === "note" && child.note) {
        return child.note;
      }

      const nested = firstNoteBeneath(child);

      if (nested) {
        return nested;
      }
    }

    return undefined;
  },
  resolveGroupingCover = function resolveGroupingCover(
    node: DomainTypes.ShowcaseNode | undefined,
  ): DomainTypes.Note | undefined {
    if (node?.cover_note) {
      return node.cover_note;
    }

    return firstNoteBeneath(node);
  };

export default resolveGroupingCover;
