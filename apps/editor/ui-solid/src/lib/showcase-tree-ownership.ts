import type DomainTypes from "../types/domain";
import showcaseTreeIndexModule from "./showcase-tree-index";

type ShowcaseCountSource =
  | Readonly<
      Pick<
        DomainTypes.Showcase,
        "catalog_entry_count" | "owned_count" | "entry_count" | "note_count"
      >
    >
  | Readonly<Record<string, unknown>>;

const {
    buildShowcaseTreeIndex: buildShowcaseTreeIndexSolid,
    findNodeByIdFromIndex: findNodeByIdFromIndexSolid,
    findNodeIdForNoteFromIndex: findNodeIdForNoteFromIndexSolid,
  } = showcaseTreeIndexModule,
  // The Note's owned flag as the tree currently holds it. An ownership write
  // Reads this, not the render-time Note, so a second write (Undo) reverts from
  // The live value rather than from the value before the first write.
  noteOwnedInTreeSolid = function noteOwnedInTreeSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    noteIdSolid: number,
  ): boolean | undefined {
    const indexSolid = buildShowcaseTreeIndexSolid(nodesSolid),
      nodeIdSolid = findNodeIdForNoteFromIndexSolid(indexSolid, noteIdSolid);
    if (nodeIdSolid === undefined) {
      return undefined;
    }
    return findNodeByIdFromIndexSolid(indexSolid, nodeIdSolid)?.note?.owned;
  },
  // The showcase list row's sidebar count. A catalog showcase prints owned over
  // Total entries; a presentation-only showcase keeps its note count. `undefined`
  // Lets the sidebar fall back to initials when the payload has no count yet.
  finiteCountSolid = function finiteCountSolid(valueSolid: unknown): number {
    if (Number.isFinite(valueSolid)) {
      return Number(valueSolid);
    }
    return 0;
  },
  catalogShowcaseCountSolid = function catalogShowcaseCountSolid(
    showcaseSolid: ShowcaseCountSource,
  ): string | undefined {
    const catalogEntryCountSolid = Number(
      showcaseSolid.catalog_entry_count ?? 0,
    );

    if (catalogEntryCountSolid <= 0) {
      return undefined;
    }
    {
      const ownedSolid = finiteCountSolid(showcaseSolid.owned_count),
        totalSolid = finiteCountSolid(showcaseSolid.entry_count);
      return `${ownedSolid} / ${totalSolid}`;
    }
  },
  showcaseCountLabelSolid = function showcaseCountLabelSolid(
    showcaseSolid?: ShowcaseCountSource,
  ): string | undefined {
    if (!showcaseSolid) {
      return undefined;
    }
    const catalogCountSolid = catalogShowcaseCountSolid(showcaseSolid);

    if (catalogCountSolid !== undefined) {
      return catalogCountSolid;
    }
    if (Number.isFinite(showcaseSolid.note_count)) {
      return String(showcaseSolid.note_count);
    }
    return undefined;
  },
  showcaseTreeOwnershipModuleSolid = {
    noteOwnedInTree: noteOwnedInTreeSolid,
    showcaseCountLabel: showcaseCountLabelSolid,
  };

export default showcaseTreeOwnershipModuleSolid;
