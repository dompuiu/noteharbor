// Showcase-wide image preview helpers (view mode only). The preview is a
// Flattened slideshow over every visible note in the showcase, in the order
// The notes appear: top-level categories in position order, then each level's
// Children recursively. Empty groupings/categories (no notes beneath them)
// Are skipped, matching `visibleChildNodes` view semantics. Notes without
// Any image produce no items and are excluded entirely.
import type DomainTypes from "../types/domain";
import showcaseImagesModule from "./showcase-images";
import showcaseNoteLabelsModule from "./showcase-note-labels";
import showcaseTreeModule from "./showcase-tree";
import textValue from "./text";

interface ShowcasePreviewNote {
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
}

interface ShowcasePreviewItem {
  readonly alt: string;
  readonly kind: "front" | "back";
  readonly label: string;
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
  readonly noteId: number;
  readonly noteLabel: string;
  readonly src: string;
  readonly thumb: string;
}

// Depth-first visible notes. Returns [{ nodeId, note }] in display order.
const { countNoteNodes, findNodeById, findNodeIdPath } = showcaseTreeModule,
  { pickNoteImage } = showcaseImagesModule,
  { showcaseNoteDisplayParts } = showcaseNoteLabelsModule,
  collectShowcasePreviewNotes = function collectShowcasePreviewNotes(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly ShowcasePreviewNote[] {
    const out: ShowcasePreviewNote[] = [],
      walk = function walk(list: readonly DomainTypes.ShowcaseNode[]): void {
        for (const node of list) {
          if (node.node_type === "note") {
            if (node.note) {
              out.push({ nodeId: node.id, note: node.note });
            }
            continue;
          }

          if (!(
            node.node_type === "grouping" || node.node_type === "category"
          )) {
            continue;
          }

          if (countNoteNodes([node]) === 0) {
            continue;
          }
          walk(node.children);
        }
      };

    walk(nodes ?? []);
    return out;
  },
  fullSource = function fullSource(
    note: DomainTypes.Note,
    type: string,
  ): string {
    return (
      pickNoteImage(note, type, "full") ||
      pickNoteImage(note, type, "thumbnail")
    );
  },
  thumbSource = function thumbSource(
    note: DomainTypes.Note,
    type: string,
  ): string {
    return (
      pickNoteImage(note, type, "thumbnail") ||
      pickNoteImage(note, type, "full")
    );
  },
  // The note's identity for the popover's visible heading: the side lives in the
  // Front | Back toggle beside it, never in this string.
  showcasePreviewLabel = function showcasePreviewLabel(
    note: DomainTypes.Note | undefined,
  ): string {
    const parts = showcaseNoteDisplayParts(note);
    if (parts.length > 0) {
      return parts.join(", ");
    }
    return "Untitled note";
  },
  previewItemsForNote = function previewItemsForNote(
    nodeId: number,
    note: DomainTypes.Note,
  ): readonly ShowcasePreviewItem[] {
    const items: ShowcasePreviewItem[] = [],
      frontSource = fullSource(note, "front"),
      backSource = fullSource(note, "back"),
      frontThumb = thumbSource(note, "front"),
      backThumb = thumbSource(note, "back"),
      noteLabel = showcasePreviewLabel(note);

    if (frontSource) {
      items.push({
        alt: `${noteLabel}, Front`,
        kind: "front",
        label: "Front",
        nodeId,
        note,
        noteId: note.id,
        noteLabel,
        src: frontSource,
        thumb: frontThumb,
      });
    }

    if (backSource) {
      items.push({
        alt: `${noteLabel}, Back`,
        kind: "back",
        label: "Back",
        nodeId,
        note,
        noteId: note.id,
        noteLabel,
        src: backSource,
        thumb: backThumb,
      });
    }

    return items;
  },
  // Flattened front/back items over the whole showcase. Missing sides are
  // Skipped (no `includeMissingSides`): imageless notes yield zero items.
  getShowcasePreviewItems = function getShowcasePreviewItems(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly ShowcasePreviewItem[] {
    const items: ShowcasePreviewItem[] = [];

    for (const { nodeId, note } of collectShowcasePreviewNotes(nodes)) {
      items.push(...previewItemsForNote(nodeId, note));
    }

    return items;
  },
  // The tray's sibling filmstrip: the same front/back queue over a plain Note
  // List, because siblings need not be Showcase nodes and never enter the URL.
  getSiblingPreviewItems = function getSiblingPreviewItems(
    notes: readonly DomainTypes.Note[] | undefined,
  ): readonly ShowcasePreviewItem[] {
    const items: ShowcasePreviewItem[] = [],
      availableNotes = notes ?? [];

    for (const note of availableNotes) {
      items.push(...previewItemsForNote(note.id, note));
    }

    return items;
  },
  // Index of the requested card face. Falls back to the node's first item when
  // The kind is missing (e.g. front requested on a back-only note); -1 when the
  // Node has no items at all.
  findShowcasePreviewIndex = function findShowcasePreviewIndex(
    items: readonly ShowcasePreviewItem[],
    nodeId: number,
    kind: string,
  ): number {
    const exact = items.findIndex(
      (item) => item.nodeId === nodeId && item.kind === kind,
    );

    if (exact !== -1) {
      return exact;
    }

    return items.findIndex((item) => item.nodeId === nodeId);
  },
  parseShowcasePreviewParameter = function parseShowcasePreviewParameter(
    value?: unknown,
  ): { kind: "front" | "back"; nodeId: number } | undefined {
    if (typeof value !== "string" || !value.trim()) {
      return undefined;
    }

    const [rawId, rawKind] = value.split(":", 2);

    if (rawKind !== "front" && rawKind !== "back") {
      return undefined;
    }

    {
      const nodeId = Number(rawId);

      if (!Number.isInteger(nodeId)) {
        return undefined;
      }

      return { kind: rawKind, nodeId };
    }
  },
  formatShowcasePreviewParameter = function formatShowcasePreviewParameter(
    nodeId: number,
    kind: string,
  ): string {
    return `${nodeId}:${kind}`;
  },
  // Search string preserving the drill `node` alongside `preview`. `node` is
  // The raw string from the URL (kept verbatim so category deep links survive);
  // Null clears that parameter.
  buildShowcasePreviewSearch = function buildShowcasePreviewSearch({
    node,
    previewNodeId,
    previewKind,
  }: {
    readonly node?: unknown;
    readonly previewNodeId?: number;
    readonly previewKind?: string;
  }): string {
    const parameters = new URLSearchParams();

    if (node != undefined && textValue(node).trim() !== "") {
      parameters.set("node", textValue(node).trim());
    }

    if (previewNodeId != undefined && previewKind != undefined) {
      parameters.set(
        "preview",
        formatShowcasePreviewParameter(previewNodeId, previewKind),
      );
    }

    {
      const text = parameters.toString();
      if (text) {
        return `?${text}`;
      }
      return "";
    }
  },
  // The drilled level containing the preview node: the deepest grouping
  // Ancestor, or undefined for the expanded root (top-level notes and notes under a
  // Category). Categories never have their own level.
  getShowcasePreviewContainingLevelId =
    function getShowcasePreviewContainingLevelId(
      nodes: readonly DomainTypes.ShowcaseNode[],
      previewNodeId: number,
    ): number | undefined {
      const path = findNodeIdPath(nodes, previewNodeId);

      if (path.length === 0) {
        return undefined;
      }

      {
        const ancestors = path.slice(0, -1);

        for (let index = ancestors.length - 1; index >= 0; index -= 1) {
          const ancestor = findNodeById(nodes, ancestors[index]);

          if (ancestor?.node_type === "grouping") {
            return ancestor.id;
          }
        }
      }

      return undefined;
    },
  showcasePreviewModule = {
    buildShowcasePreviewSearch,
    collectShowcasePreviewNotes,
    findShowcasePreviewIndex,
    getShowcasePreviewContainingLevelId,
    getShowcasePreviewItems,
    getSiblingPreviewItems,
    parseShowcasePreviewParam: parseShowcasePreviewParameter,
    showcasePreviewLabel,
  };

export default showcasePreviewModule;
