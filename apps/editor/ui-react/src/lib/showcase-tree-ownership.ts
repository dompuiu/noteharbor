import type DomainTypes from "../types/domain";
import showcaseTreeWalkModule from "./showcase-tree-walk";

const { findNodeById, findNodeIdForNote } = showcaseTreeWalkModule,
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
  showcaseTreeOwnershipModule = {
    noteOwnedInTree,
    showcaseCountLabel,
  };

export default showcaseTreeOwnershipModule;
