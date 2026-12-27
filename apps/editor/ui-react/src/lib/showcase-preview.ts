// Showcase-wide image preview helpers (view mode only): a flattened slideshow
// Over every visible note in depth-first order, skipping empty containers and notes without images.
import type DomainTypes from "../types/domain";
import showcaseImagesModule from "./showcase-images";
import showcaseNoteLabelsModule from "./showcase-note-labels";
import showcaseTreeIndexModule from "./showcase-tree-index";
import textValue from "./text";

interface ShowcasePreviewNote {
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
}
interface PreviewNoteInfo {
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
  readonly noteLabel: string;
}
interface ShowcasePreviewSearchOptions {
  readonly node?: unknown;
  readonly previewKind?: string;
  readonly previewNodeId?: number;
}
interface MutableSearchParameters {
  readonly set: (name: string, value: string) => void;
}
interface SearchParametersStringifier {
  readonly toString: () => string;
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
const { pickNoteImage } = showcaseImagesModule,
  { showcaseNoteDisplayParts } = showcaseNoteLabelsModule,
  collectShowcasePreviewNotes = function collectShowcasePreviewNotes(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly ShowcasePreviewNote[] {
    const out: ShowcasePreviewNote[] = [],
      visit = (list: readonly DomainTypes.ShowcaseNode[] | undefined): void => {
        if (!list) {
          return;
        }
        for (const node of list) {
          if (node.node_type === "note" && node.note) {
            out.push({ nodeId: node.id, note: node.note });
          } else if (node.node_type !== "note") {
            visit(node.children);
          }
        }
      };
    visit(nodes);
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
  // The note's identity for the popover heading; the side lives in the toggle.
  showcasePreviewLabel = function showcasePreviewLabel(
    note: DomainTypes.Note | undefined,
  ): string {
    const parts = showcaseNoteDisplayParts(note);
    if (parts.length > 0) {
      return parts.join(", ");
    }
    return "Untitled note";
  },
  previewSideLabel = function previewSideLabel(kind: "front" | "back"): string {
    if (kind === "front") {
      return "Front";
    }
    return "Back";
  },
  makePreviewItem = function makePreviewItem(
    noteInfo: PreviewNoteInfo,
    kind: "front" | "back",
    sources: { readonly src: string; readonly thumb: string },
  ): ShowcasePreviewItem {
    const label = previewSideLabel(kind);
    return {
      alt: `${noteInfo.noteLabel}, ${label}`,
      kind,
      label,
      nodeId: noteInfo.nodeId,
      note: noteInfo.note,
      noteId: noteInfo.note.id,
      noteLabel: noteInfo.noteLabel,
      src: sources.src,
      thumb: sources.thumb,
    };
  },
  previewItemsForSide = function previewItemsForSide(
    noteInfo: PreviewNoteInfo,
    kind: "front" | "back",
    source: string,
  ): readonly ShowcasePreviewItem[] {
    if (!source) {
      return [];
    }
    return [
      makePreviewItem(noteInfo, kind, {
        src: source,
        thumb: thumbSource(noteInfo.note, kind),
      }),
    ];
  },
  previewItemsForNote = function previewItemsForNote(
    nodeId: number,
    note: DomainTypes.Note,
  ): readonly ShowcasePreviewItem[] {
    const noteInfo: PreviewNoteInfo = {
      nodeId,
      note,
      noteLabel: showcasePreviewLabel(note),
    };
    return [
      ...previewItemsForSide(noteInfo, "front", fullSource(note, "front")),
      ...previewItemsForSide(noteInfo, "back", fullSource(note, "back")),
    ];
  },
  // Flattened front/back items over the whole showcase; missing sides are skipped.
  getShowcasePreviewItems = function getShowcasePreviewItems(
    nodes: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly ShowcasePreviewItem[] {
    const items: ShowcasePreviewItem[] = [];
    for (const { nodeId, note } of collectShowcasePreviewNotes(nodes)) {
      items.push(...previewItemsForNote(nodeId, note));
    }
    return items;
  },
  // The tray's sibling filmstrip: the same queue over a plain note list.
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
  // Index of the requested card face, falling back to the node's first item.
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
  parsePreviewNodeId = function parsePreviewNodeId(
    rawId: string,
  ): number | undefined {
    const nodeId = Number(rawId);
    if (!Number.isInteger(nodeId)) {
      return undefined;
    }
    return nodeId;
  },
  previewParameterForNode = function previewParameterForNode(
    kind: "front" | "back",
    rawId: string,
  ): { kind: "front" | "back"; nodeId: number } | undefined {
    const nodeId = parsePreviewNodeId(rawId);
    if (nodeId === undefined) {
      return undefined;
    }
    return { kind, nodeId };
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
    return previewParameterForNode(rawKind, rawId);
  },
  formatShowcasePreviewParameter = function formatShowcasePreviewParameter(
    nodeId: number,
    kind: string,
  ): string {
    return `${nodeId}:${kind}`;
  },
  // Search string preserving the drill `node` alongside `preview`.
  applyNodeSearchParameter = function applyNodeSearchParameter(
    parameters: MutableSearchParameters,
    node: unknown,
  ): void {
    if (node === null || node === undefined) {
      return;
    }
    const trimmed = textValue(node).trim();
    if (trimmed) {
      parameters.set("node", trimmed);
    }
  },
  applyPreviewSearchParameter = function applyPreviewSearchParameter(
    parameters: MutableSearchParameters,
    previewNodeId: number | undefined,
    previewKind: string | undefined,
  ): void {
    if (previewNodeId !== undefined && previewKind !== undefined) {
      parameters.set(
        "preview",
        formatShowcasePreviewParameter(previewNodeId, previewKind),
      );
    }
  },
  querySearchSuffix = function querySearchSuffix(
    parameters: SearchParametersStringifier,
  ): string {
    const text = parameters.toString();
    if (text) {
      return `?${text}`;
    }
    return "";
  },
  buildShowcasePreviewSearch = function buildShowcasePreviewSearch(
    options: ShowcasePreviewSearchOptions,
  ): string {
    const parameters = new URLSearchParams();
    applyNodeSearchParameter(parameters, options.node);
    applyPreviewSearchParameter(
      parameters,
      options.previewNodeId,
      options.previewKind,
    );
    return querySearchSuffix(parameters);
  },
  // The drilled level containing the preview node: its deepest grouping ancestor.
  { buildShowcaseTreeIndex, findNodeByIdFromIndex, findNodeIdPathFromIndex } =
    showcaseTreeIndexModule,
  findGroupingAncestor = function findGroupingAncestor(
    index: Readonly<ReturnType<typeof buildShowcaseTreeIndex>>,
    ancestors: readonly number[],
  ): number | undefined {
    for (let position = ancestors.length - 1; position >= 0; position -= 1) {
      const ancestor = findNodeByIdFromIndex(index, ancestors[position]);
      if (ancestor?.node_type === "grouping") {
        return ancestor.id;
      }
    }
    return undefined;
  },
  getShowcasePreviewContainingLevelId =
    function getShowcasePreviewContainingLevelId(
      nodes: readonly DomainTypes.ShowcaseNode[],
      previewNodeId: number,
    ): number | undefined {
      const index = buildShowcaseTreeIndex(nodes),
        path = findNodeIdPathFromIndex(index, previewNodeId);
      if (path.length === 0) {
        return undefined;
      }
      return findGroupingAncestor(index, path.slice(0, -1));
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
